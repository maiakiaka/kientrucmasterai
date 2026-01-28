
import React, { useState, useRef } from 'react';
import { Icon } from './icons';
import type { SourceImage, AddObjectState, ModelConfig } from '../types';
import { addObjectToImage } from '../services/geminiService';

// --- Reusable Components ---
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl h-full flex flex-col">
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex-shrink-0">{title}</h2>
        <div className="flex-grow flex flex-col">{children}</div>
    </div>
);

const ImageUpload: React.FC<{
    sourceImage: SourceImage | null;
    onImageUpload: (image: SourceImage) => void;
    onRemove: () => void;
    heightClass?: string;
    placeholder?: string;
}> = ({ sourceImage, onImageUpload, onRemove, heightClass = 'h-48', placeholder }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const processFile = (file: File) => {
        // Strict MIME type validation to prevent API 400 errors (e.g. AVIF)
        const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            alert('Định dạng file không được hỗ trợ bởi AI. Vui lòng sử dụng PNG, JPG hoặc WEBP.');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const base64 = (e.target?.result as string).split(',')[1];
            if (base64) {
                onImageUpload({ base64, mimeType: file.type });
            }
        };
        reader.readAsDataURL(file);
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) processFile(file);
    };
    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDraggingOver(true); };
    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDraggingOver(false); };
    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) processFile(file);
    };
    const handleRemove = (e: React.MouseEvent) => { e.stopPropagation(); onRemove(); };

    return (
        <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative group border-2 border-dashed rounded-lg p-2 flex items-center justify-center ${heightClass} hover:border-[var(--border-interactive)] transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
            onClick={() => fileInputRef.current?.click()}
        >
            {sourceImage ? (
                <>
                    <img src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} alt="Source" className="max-h-full max-w-full object-contain rounded" />
                    <button onClick={handleRemove} className="absolute top-1 right-1 bg-black/50 rounded-full text-white hover:bg-black/80 p-0.5 transition-colors opacity-0 group-hover:opacity-100 z-10" aria-label="Remove source image">
                        <Icon name="x-circle" className="w-5 h-5" />
                    </button>
                </>
            ) : (
                <div className="text-center text-[var(--text-secondary)] pointer-events-none">
                    <p>{placeholder || 'Tải Lên'}</p>
                    <p className="text-xs">PNG, JPG, WEBP</p>
                </div>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
        </div>
    );
};

const ImageCompareSlider: React.FC<{ beforeImage: string | null; afterImage: string; }> = ({ beforeImage, afterImage }) => {
    const [sliderPosition, setSliderPosition] = useState(50);
    const containerRef = useRef<HTMLDivElement>(null);
    const isDragging = useRef(false);

    const handleMove = (clientX: number) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
        const percent = (x / rect.width) * 100;
        setSliderPosition(percent);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        isDragging.current = true;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (isDragging.current) {
            handleMove(e.clientX);
        }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        isDragging.current = false;
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    };

    if (!beforeImage) {
        return <img src={afterImage} alt="Result" className="max-w-full max-h-full object-contain rounded-md" />;
    }

    return (
        <div
            ref={containerRef}
            className="relative w-full h-full select-none overflow-hidden rounded-md cursor-ew-resize group/slider"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
        >
            <img src={beforeImage} alt="Before" className="absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />
            <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none" style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}>
                <img src={afterImage} alt="After" className="absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />
            </div>
            <div className="absolute top-0 bottom-0 w-1 bg-white/50 pointer-events-none z-10" style={{ left: `calc(${sliderPosition}% - 0.5px)` }}></div>
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 bg-[var(--bg-surface-4)]/80 backdrop-blur-sm border-2 border-white/50 rounded-full flex items-center justify-center text-white pointer-events-none shadow-lg transition-transform group-hover/slider:scale-110 z-10" style={{ left: `${sliderPosition}%` }}>
                <Icon name="arrows-right-left" className="w-5 h-5" />
            </div>
            <div className="absolute top-2 left-2 bg-black/60 text-white text-xs font-semibold px-2 py-1 rounded-md pointer-events-none z-10">Ảnh Gốc</div>
            <div className="absolute top-2 right-2 bg-black/60 text-white text-xs font-semibold px-2 py-1 rounded-md pointer-events-none z-10" style={{ opacity: sliderPosition > 60 ? 1 : 0, transition: 'opacity 0.2s' }}>Kết Quả</div>
        </div>
    );
};

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
        <div className="bg-[var(--bg-surface-4)]/80 backdrop-blur-lg border border-[var(--border-1)] rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col relative" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={onClose}
            className="absolute -top-4 -right-4 bg-[var(--bg-interactive)] text-[var(--text-interactive)] rounded-full p-2 hover:bg-[var(--bg-interactive-hover)] transition-transform duration-200 hover:scale-110 z-10"
            aria-label="Đóng"
          >
            <Icon name="x-mark" className="w-6 h-6" />
          </button>
          <div className="p-2 flex-grow overflow-auto flex items-center justify-center">
              <img src={imageUrl} alt="Fullscreen view" className="max-w-full max-h-full object-contain rounded-md" />
          </div>
        </div>
      </div>
    );
};

// --- Main Component ---
interface AddObjectTabProps {
    state: AddObjectState;
    setState: React.Dispatch<React.SetStateAction<AddObjectState>>;
    onGenerationComplete: (prompt: string, images: string[]) => void;
    modelConfig: ModelConfig;
    onAdjustRequest: (imageUrl: string) => void;
    onCreateVideoRequest: (imageUrl: string) => void;
}

export const AddObjectTab: React.FC<AddObjectTabProps> = ({ state, setState, onGenerationComplete, modelConfig, onAdjustRequest, onCreateVideoRequest }) => {
    const { sourceImage, referenceImage, prompt, resultImage, isLoading } = state;
    const [isFullscreen, setIsFullscreen] = useState(false);

    const samplePrompts = [
        'Thêm con chó vào bãi cỏ phía trước nhà',
        'Đặt chiếc ghế sofa này vào góc phòng khách',
        'Thêm người đang đi bộ trên vỉa hè',
        'Thêm chiếc xe hơi đậu ở gara',
        'Đặt lọ hoa này lên bàn ăn',
        'Thêm một con mèo đang nằm ngủ trên ghế'
    ];

    const handleGenerate = async () => {
        if (!sourceImage || !referenceImage) {
            alert("Vui lòng tải lên cả ảnh nền và ảnh đối tượng.");
            return;
        }
        if (!prompt) {
            alert("Vui lòng nhập mô tả vị trí hoặc cách thêm đối tượng.");
            return;
        }
        setState(prev => ({...prev, isLoading: true, resultImage: null}));
        try {
            const result = await addObjectToImage(sourceImage, referenceImage, prompt, modelConfig);
            if (result) {
                setState(prev => ({...prev, resultImage: result}));
                onGenerationComplete(prompt, [result]);
            } else {
                throw new Error("AI did not return an image.");
            }
        } catch (error) {
            console.error("Add object failed:", error);
            alert(`Đã xảy ra lỗi khi thêm đối tượng: ${error instanceof Error ? error.message : "Lỗi không xác định"}`);
        } finally {
            setState(prev => ({...prev, isLoading: false}));
        }
    };

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column - Inputs */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <Section title="1. Tải Lên Ảnh">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Ảnh Nền</label>
                                <ImageUpload 
                                    sourceImage={sourceImage} 
                                    onImageUpload={(img) => setState(prev => ({...prev, sourceImage: img}))} 
                                    onRemove={() => setState(prev => ({...prev, sourceImage: null}))} 
                                    heightClass="h-40" 
                                    placeholder="Tải Ảnh Nền"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Ảnh Đối Tượng</label>
                                <ImageUpload 
                                    sourceImage={referenceImage} 
                                    onImageUpload={(img) => setState(prev => ({...prev, referenceImage: img}))} 
                                    onRemove={() => setState(prev => ({...prev, referenceImage: null}))} 
                                    heightClass="h-40" 
                                    placeholder="Tải Ảnh Đối Tượng"
                                />
                            </div>
                        </div>
                    </Section>
                    
                    <Section title="2. Mô Tả Vị Trí">
                        <div className="flex flex-col h-full">
                            <textarea
                                value={prompt}
                                onChange={(e) => setState(prev => ({...prev, prompt: e.target.value}))}
                                placeholder="Ví dụ: Đặt chiếc ghế vào góc trái phòng khách, hướng ra cửa sổ..."
                                className="w-full bg-[var(--bg-surface-3)] p-3 rounded-md min-h-[100px] resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none mb-3"
                            />
                            <div className="flex flex-wrap gap-2 mb-4">
                                {samplePrompts.map(p => (
                                    <button
                                        key={p}
                                        onClick={() => setState(prev => ({...prev, prompt: p}))}
                                        className="text-xs bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold py-1.5 px-3 rounded-full transition-colors border border-[var(--border-2)]"
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                            <button
                                onClick={handleGenerate}
                                disabled={isLoading || !sourceImage || !referenceImage || !prompt}
                                className="w-full mt-auto bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed transform hover:scale-[1.02]"
                            >
                                <Icon name="sparkles" className="w-5 h-5" />
                                {isLoading ? 'Đang Xử Lý...' : 'Thêm Đối Tượng'}
                            </button>
                        </div>
                    </Section>
                </div>

                {/* Right Column - Result */}
                <div className="lg:col-span-2">
                    <Section title="3. Kết Quả">
                        <div className="w-full h-full min-h-[400px] bg-black/20 rounded-lg flex items-center justify-center relative group overflow-hidden">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center text-center p-4">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--text-accent)] shadow-[0_0_15px_rgba(255,255,255,0.3)]"></div>
                                    <p className="mt-6 font-bold text-lg text-[var(--text-primary)] tracking-wide animate-pulse">AI ĐANG THÊM ĐỐI TƯỢNG...</p>
                                    <p className="text-xs text-[var(--text-tertiary)] mt-2">Đang ghép đối tượng vào không gian...</p>
                                </div>
                            ) : resultImage ? (
                                <>
                                    <ImageCompareSlider 
                                        beforeImage={sourceImage ? `data:${sourceImage.mimeType};base64,${sourceImage.base64}` : null} 
                                        afterImage={resultImage} 
                                    />
                                    <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                        <button 
                                            onClick={() => setIsFullscreen(true)} 
                                            className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5 shadow-md"
                                            title="Phóng To"
                                        >
                                            <Icon name="arrows-expand" className="w-4 h-4" />
                                            <span>Phóng To</span>
                                        </button>
                                        <button 
                                            onClick={() => onAdjustRequest(resultImage)} 
                                            className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5 shadow-md"
                                            title="Chỉnh màu"
                                        >
                                            <Icon name="adjustments" className="w-4 h-4" />
                                            <span>Chỉnh màu</span>
                                        </button>
                                        <button 
                                            onClick={() => onCreateVideoRequest(resultImage)} 
                                            className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5 shadow-md"
                                            title="Tạo Video"
                                        >
                                            <Icon name="film" className="w-4 h-4" />
                                            <span>Tạo Video</span>
                                        </button>
                                        <a 
                                            href={resultImage} 
                                            download={`nbox-ai-add-object-${Date.now()}.png`} 
                                            className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5 shadow-md"
                                            title="Tải Về"
                                        >
                                            <Icon name="download" className="w-4 h-4" />
                                            <span>Tải</span>
                                        </a>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center text-[var(--text-tertiary)]">
                                    <Icon name="cube" className="w-20 h-20 mx-auto mb-4 opacity-30" />
                                    <p className="text-lg font-medium">Kết quả sẽ xuất hiện ở đây.</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
            {isFullscreen && resultImage && (
                <ImageViewerModal imageUrl={resultImage} onClose={() => setIsFullscreen(false)} />
            )}
        </>
    );
};
