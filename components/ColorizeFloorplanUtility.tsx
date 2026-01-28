
import React, { useState } from 'react';
import { Icon } from './icons';
import type { SourceImage, ColorizeFloorplanState, ModelConfig } from '../types';
import { colorizeFloorplan } from '../services/geminiService';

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
                    <p>Tải Lên Floorplan</p>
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

const styles = [
    { id: 'modern', label: 'Hiện đại (Modern)', prompt: 'Modern interior design style, neutral colors, wood flooring, clean lines, contemporary furniture layout' },
    { id: 'watercolor', label: 'Màu nước (Watercolor)', prompt: 'Artistic watercolor architectural rendering, soft pastel colors, hand-drawn feel, texture paper background' },
    { id: 'minimalist', label: 'Tối giản (Minimalist)', prompt: 'Minimalist style, monochrome palette, light wood, sleek, simple and elegant' },
    { id: 'vintage', label: 'Cổ điển (Vintage)', prompt: 'Vintage style, warm tones, retro furniture colors, textured, cozy atmosphere' },
    { id: 'realistic', label: 'Thực tế (Photoreal)', prompt: 'Photorealistic material rendering, detailed textures, realistic lighting, shadows, high definition' },
    { id: 'blueprint', label: 'Blueprint', prompt: 'Technical blueprint style, white lines on blue background, architectural aesthetic' },
];

interface ColorizeFloorplanUtilityProps {
    onBack: () => void;
    onGenerationComplete: (prompt: string, images: string[]) => void;
    state: ColorizeFloorplanState;
    setState: (update: Partial<ColorizeFloorplanState>) => void;
    modelConfig: ModelConfig;
    onAdjustRequest: (imageUrl: string) => void;
    onEditRequest: (imageUrl: string) => void;
}

export const ColorizeFloorplanUtility: React.FC<ColorizeFloorplanUtilityProps> = ({ 
    onBack, 
    onGenerationComplete, 
    state, 
    setState, 
    modelConfig,
    onAdjustRequest,
    onEditRequest
}) => {
    const { sourceImage, results, selectedStyle, isLoading, customPrompt } = state;
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!sourceImage) {
            alert("Vui lòng tải lên ảnh mặt bằng.");
            return;
        }
        if (!selectedStyle) {
            alert("Vui lòng chọn một phong cách.");
            return;
        }

        const styleObj = styles.find(s => s.id === selectedStyle);
        if (!styleObj) return;

        let finalPrompt = styleObj.prompt;
        if (customPrompt && customPrompt.trim()) {
            finalPrompt += `. User additional requirements: ${customPrompt}`;
        }

        setState({ isLoading: true, results: [] });
        try {
            const images = await colorizeFloorplan(sourceImage, finalPrompt, modelConfig);
            if (images && images.length > 0) {
                setState({ results: images });
                onGenerationComplete(`Đổ màu Floorplan: ${styleObj.label}`, images);
            } else {
                throw new Error("AI did not return any images.");
            }
        } catch (error) {
            console.error("Floorplan colorization failed:", error);
            alert(`Lỗi: ${error instanceof Error ? error.message : "Unknown error"}`);
        } finally {
            setState({ isLoading: false });
        }
    };

    return (
        <>
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                    <Icon name="arrow-uturn-left" className="w-5 h-5" />
                    Quay Lại Danh Sách
                </button>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">Đổ Màu Floorplan</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Input */}
                <div className="lg:col-span-1 flex flex-col gap-8">
                    <Section title="1. Tải Lên Mặt Bằng (2D)">
                        <ImageUpload 
                            sourceImage={sourceImage} 
                            onImageUpload={(img) => setState({ sourceImage: img })} 
                            onRemove={() => setState({ sourceImage: null })} 
                            heightClass="h-48"
                        />
                    </Section>

                    <Section title="2. Chọn Phong Cách & Mô Tả">
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            {styles.map(style => (
                                <button
                                    key={style.id}
                                    onClick={() => setState({ selectedStyle: style.id })}
                                    className={`px-3 py-2 text-xs font-semibold rounded-md border transition-all ${selectedStyle === style.id ? 'bg-[var(--bg-interactive)] text-white border-transparent shadow-md' : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] border-[var(--border-2)] hover:border-[var(--border-interactive)] hover:text-[var(--text-primary)]'}`}
                                >
                                    {style.label}
                                </button>
                            ))}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Mô tả thêm (Tùy chọn)</label>
                            <textarea
                                value={customPrompt}
                                onChange={(e) => setState({ customPrompt: e.target.value })}
                                placeholder="Ví dụ: Sàn gỗ màu óc chó, sofa màu xanh navy, thảm lông..."
                                className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-24 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                            />
                        </div>
                    </Section>

                    <button
                        onClick={handleGenerate}
                        disabled={isLoading || !sourceImage || !selectedStyle}
                        className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
                    >
                        <Icon name="sparkles" className="w-5 h-5" />
                        {isLoading ? 'Đang Xử Lý...' : 'Đổ Màu Mặt Bằng'}
                    </button>
                </div>

                {/* Right Column: Results */}
                <div className="lg:col-span-2">
                    <Section title="3. Kết Quả">
                        <div className="min-h-[220px]">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center min-h-[220px]">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--text-accent)]"></div>
                                    <p className="mt-4 font-semibold text-[var(--text-secondary)]">AI đang tô màu cho mặt bằng...</p>
                                </div>
                            ) : results.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {results.map((img, index) => (
                                        <div key={index} className="relative group bg-[var(--bg-surface-4)] rounded-lg overflow-hidden shadow-lg border border-[var(--border-1)]">
                                            <div className="aspect-[4/3] w-full bg-black/20 flex items-center justify-center">
                                                <img src={img} alt={`Result ${index}`} className="w-full h-full object-contain" />
                                            </div>
                                            <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                                <button onClick={() => setFullscreenImage(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Phóng To">
                                                    <Icon name="arrows-expand" className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => onEditRequest(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh sửa">
                                                    <Icon name="brush" className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => onAdjustRequest(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh màu">
                                                    <Icon name="adjustments" className="w-4 h-4" />
                                                </button>
                                                <a href={img} download={`nbox-floorplan-${index}-${Date.now()}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tải">
                                                    <Icon name="download" className="w-4 h-4" />
                                                </a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center text-[var(--text-tertiary)] min-h-[220px]">

                                    <Icon name="photo" className="w-16 h-16 mx-auto mb-4 opacity-50" />
                                    <p>Kết quả sẽ hiển thị tại đây.</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>

            {fullscreenImage && <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />}
        </>
    );
};
