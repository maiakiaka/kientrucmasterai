
import React, { useState, useRef, useCallback } from 'react';
import { Icon } from './icons';
import { upscaleImage } from '../services/geminiService';
import type { SourceImage, UpscaleState } from '../types';

// --- Reusable Components (Duplicated for self-containment if needed or imported) ---
// We can reuse common logic if we extract it, but for now, keeping it self-contained for the tab.

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl">
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">{title}</h2>
        {children}
    </div>
);

const ImageUpload: React.FC<{
    sourceImage: SourceImage | null;
    onImageUpload: (image: SourceImage) => void;
    onRemove: () => void;
}> = ({ sourceImage, onImageUpload, onRemove }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const processFile = (file: File) => {
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = (e.target?.result as string).split(',')[1];
                if (base64) {
                    onImageUpload({ base64, mimeType: file.type });
                }
            };
            reader.readAsDataURL(file);
        } else {
            alert('Vui lòng tải lên một tệp ảnh hợp lệ (PNG, JPG, WEBP).');
        }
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
            className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-48 mb-4 hover:border-[var(--border-interactive)] transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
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
                    <p>Tải Lên Ảnh Cần Upscale</p>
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

    const handleMove = useCallback((clientX: number) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
        const percent = (x / rect.width) * 100;
        setSliderPosition(percent);
    }, []);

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
            <div className="absolute top-2 right-2 bg-black/60 text-white text-xs font-semibold px-2 py-1 rounded-md pointer-events-none z-10" style={{ opacity: sliderPosition > 60 ? 1 : 0, transition: 'opacity 0.2s' }}>Đã Upscale</div>
        </div>
    );
};

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface-4)]/80 backdrop-blur-lg border border-[var(--border-1)] rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col relative" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute -top-4 -right-4 bg-[var(--bg-interactive)] text-white rounded-full p-2 hover:bg-[var(--bg-interactive-hover)] transition-transform duration-200 hover:scale-110 z-10" aria-label="Đóng"><Icon name="x-mark" className="w-6 h-6" /></button>
        <div className="p-2 flex-grow overflow-auto flex items-center justify-center"><img src={imageUrl} alt="Fullscreen view" className="max-w-full max-h-full object-contain rounded-md" /></div>
      </div>
    </div>
  );
};

interface UpscaleTabProps {
    state: UpscaleState;
    setState: React.Dispatch<React.SetStateAction<UpscaleState>>;
}

export const UpscaleTab: React.FC<UpscaleTabProps> = ({ state, setState }) => {
    const { sourceImage, resultImage, isLoading, currentResolution } = state;
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

    const handleUpscale = async (resolution: '2K' | '4K') => {
        if (!sourceImage) return;
        setState(prev => ({ ...prev, isLoading: true, resultImage: null, currentResolution: resolution }));
        try {
            // We force Pro model for this specific feature as requested by using usePro: true in modelConfig
            const result = await upscaleImage(sourceImage, resolution.toLowerCase() as '2k' | '4k', { usePro: true, resolution: resolution });
            if (result) {
                setState(prev => ({ ...prev, resultImage: result }));
            } else {
                throw new Error("AI did not return an image.");
            }
        } catch (error) {
            console.error("Upscale failed:", error);
            alert(`Lỗi Upscale: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setState(prev => ({ ...prev, isLoading: false }));
        }
    };

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column */}
                <div className="lg:col-span-1 flex flex-col gap-8">
                    <Section title="1. Tải Lên Ảnh Gốc">
                        <ImageUpload
                            sourceImage={sourceImage}
                            onImageUpload={(img) => setState(prev => ({ ...prev, sourceImage: img, resultImage: null }))}
                            onRemove={() => setState(prev => ({ ...prev, sourceImage: null, resultImage: null }))}
                        />
                    </Section>
                    <Section title="2. Chọn Độ Phân Giải">
                        <div className="flex flex-col gap-3">
                            <p className="text-xs text-[var(--text-secondary)] mb-2">Sử dụng mô hình <strong>Nano Banana Pro</strong> để tăng độ phân giải và chi tiết.</p>
                            <button
                                onClick={() => handleUpscale('2K')}
                                disabled={isLoading || !sourceImage}
                                className="w-full bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed border border-[var(--border-1)] hover:border-[var(--border-interactive)]"
                            >
                                <Icon name="arrows-pointing-out" className="w-5 h-5" />
                                Upscale lên 2K
                            </button>
                            <button
                                onClick={() => handleUpscale('4K')}
                                disabled={isLoading || !sourceImage}
                                className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                            >
                                <Icon name="sparkles" className="w-5 h-5" />
                                Upscale lên 4K (Ultra HD)
                            </button>
                        </div>
                    </Section>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-2">
                    <Section title="3. Kết Quả Upscale">
                        <div className="w-full aspect-video bg-black/20 rounded-lg flex items-center justify-center min-h-[400px] lg:min-h-[550px] relative group">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center text-center p-4">
                                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-100"></div>
                                    <p className="mt-4 font-semibold text-sm text-slate-200">Đang upscale lên {currentResolution}...</p>
                                    <p className="text-xs text-slate-400 mt-1">Quá trình này có thể mất vài giây.</p>
                                </div>
                            ) : resultImage ? (
                                <>
                                    <ImageCompareSlider 
                                        beforeImage={sourceImage ? `data:${sourceImage.mimeType};base64,${sourceImage.base64}` : null} 
                                        afterImage={resultImage} 
                                    />
                                    <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                        <button 
                                            onClick={() => setFullscreenImage(resultImage)} 
                                            className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5"
                                            title="Phóng To"
                                        >
                                            <Icon name="arrows-expand" className="w-4 h-4" />
                                            <span>Phóng To</span>
                                        </button>
                                        <a 
                                            href={resultImage} 
                                            download={`nbox-ai-upscaled-${currentResolution}-${Date.now()}.png`} 
                                            className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5"
                                            title="Tải Về"
                                        >
                                            <Icon name="download" className="w-4 h-4" />
                                            <span>Tải</span>
                                        </a>
                                    </div>
                                    <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded pointer-events-none">
                                        Độ phân giải: {currentResolution}
                                    </div>
                                </>
                            ) : (
                                <div className="text-center text-[var(--text-tertiary)]">
                                    <Icon name="arrows-pointing-out" className="w-16 h-16 mx-auto mb-4" />
                                    <p>Kết quả upscale sẽ xuất hiện ở đây.</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
            {fullscreenImage && (
                <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />
            )}
        </>
    );
};
