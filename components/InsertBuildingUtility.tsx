
import React, { useState } from 'react';
import { Icon } from './icons';
import type { SourceImage, UtilitiesState, ModelConfig } from '../types';
import { insertBuildingIntoSite } from '../services/geminiService';

// --- Reusable Components ---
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
    heightClass?: string;
}> = ({ sourceImage, onImageUpload, onRemove, heightClass = 'h-48' }) => {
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
                    <p>Tải Lên</p>
                    <p className="text-xs">PNG, JPG</p>
                </div>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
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
interface InsertBuildingUtilityProps {
    onBack: () => void;
    onGenerationComplete: (prompt: string, images: string[]) => void;
    state: UtilitiesState['insertBuilding'];
    setState: (update: Partial<UtilitiesState['insertBuilding']>) => void;
    modelConfig?: ModelConfig;
}

export const InsertBuildingUtility: React.FC<InsertBuildingUtilityProps> = ({ onBack, onGenerationComplete, state, setState, modelConfig }) => {
    const { siteImage, buildingImage, prompt, resultImage, isLoading } = state;
    const [isFullscreen, setIsFullscreen] = useState(false);

    const samplePrompts = [
        'Place the house in img 2 into the red zone in the img 1. and turn it into a real photo.',
        'Place the 2d photo in img 2 into the red zone in the img 1. and turn it into a 3d real photo.'
    ];

    const handleGenerate = async () => {
        if (!siteImage || !buildingImage) {
            alert("Vui lòng tải lên cả ảnh hiện trạng và ảnh công trình.");
            return;
        }
        if (!prompt) {
            alert("Vui lòng nhập mô tả.");
            return;
        }
        setState({ isLoading: true, resultImage: null });
        try {
            const result = await insertBuildingIntoSite(siteImage, buildingImage, prompt, modelConfig);
            if (result) {
                setState({ resultImage: result });
                onGenerationComplete(prompt, [result]);
            } else {
                throw new Error("AI did not return an image.");
            }
        } catch (error) {
            console.error("Building insertion failed:", error);
            alert(`Đã xảy ra lỗi khi chèn công trình: ${error instanceof Error ? error.message : "Lỗi không xác định"}`);
        } finally {
            setState({ isLoading: false });
        }
    };

    return (
        <>
            <div>
                <div className="flex justify-between items-center mb-6">
                    <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                        <Icon name="arrow-uturn-left" className="w-5 h-5" />
                        Quay Lại Danh Sách
                    </button>
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">Chèn Công Trình Vào Hiện Trạng</h2>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column */}
                    <div className="lg:col-span-1 flex flex-col gap-8">
                        <Section title="1. Tải Lên Ảnh">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Ảnh Hiện Trạng</label>
                                    <ImageUpload sourceImage={siteImage} onImageUpload={(img) => setState({ siteImage: img })} onRemove={() => setState({ siteImage: null })} heightClass="h-40" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Ảnh Công Trình</label>
                                    <ImageUpload sourceImage={buildingImage} onImageUpload={(img) => setState({ buildingImage: img })} onRemove={() => setState({ buildingImage: null })} heightClass="h-40" />
                                </div>
                            </div>
                        </Section>
                        <Section title="2. Mô Tả">
                            <textarea
                                value={prompt}
                                onChange={(e) => setState({ prompt: e.target.value })}
                                placeholder="Mô tả cách bạn muốn chèn công trình..."
                                className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-24 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                            />
                             <div className="flex flex-col gap-2 mt-3">
                                {samplePrompts.map(p => (
                                    <button
                                        key={p}
                                        onClick={() => setState({ prompt: p })}
                                        className="text-xs text-left bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold py-2 px-3 rounded-md transition-colors"
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                        </Section>
                        <button
                            onClick={handleGenerate}
                            disabled={isLoading || !siteImage || !buildingImage}
                            className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
                        >
                            <Icon name="sparkles" className="w-5 h-5" />
                            {isLoading ? 'Đang Chèn...' : 'Chèn Công Trình'}
                        </button>
                    </div>
                    {/* Right Column */}
                    <div className="lg:col-span-2">
                        <Section title="Kết Quả">
                            <div className="w-full aspect-video bg-black/20 rounded-lg flex items-center justify-center min-h-[400px] lg:min-h-[550px] relative group">
                                {isLoading ? (
                                    <div className="flex flex-col items-center justify-center text-center p-4">
                                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-100"></div>
                                        <p className="mt-4 font-semibold text-sm text-slate-200">AI đang xử lý, vui lòng chờ...</p>
                                    </div>
                                ) : resultImage ? (
                                    <>
                                        <img src={resultImage} alt="Kết quả chèn công trình" className="max-w-full max-h-full object-contain rounded-md" />
                                        <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                            <button 
                                                onClick={() => setIsFullscreen(true)} 
                                                className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5"
                                                title="Phóng To"
                                            >
                                                <Icon name="arrows-expand" className="w-4 h-4" />
                                                <span>Phóng To</span>
                                            </button>
                                            <a 
                                                href={resultImage} 
                                                download={`nbox-ai-inserted-${Date.now()}.png`} 
                                                className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5"
                                                title="Tải Về"
                                            >
                                                <Icon name="download" className="w-4 h-4" />
                                                <span>Tải</span>
                                            </a>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center text-[var(--text-tertiary)]">
                                        <Icon name="photo" className="w-16 h-16 mx-auto mb-4" />
                                        <p>Kết quả sẽ xuất hiện ở đây.</p>
                                    </div>
                                )}
                            </div>
                        </Section>
                    </div>
                </div>
            </div>
            {isFullscreen && resultImage && (
                <ImageViewerModal imageUrl={resultImage} onClose={() => setIsFullscreen(false)} />
            )}
        </>
    );
};
