
import React, { useState } from 'react';
import { Icon } from './icons';
import type { SourceImage, UtilitiesState, GeneratedPerspectivePrompts, ModelConfig } from '../types';
import { generatePerspectivePrompts, generateImages } from '../services/geminiService';

// --- Local Modern Spinner Component ---
const ModernSpinner: React.FC<{ label?: string }> = ({ label = "Đang xử lý..." }) => (
  <div className="flex flex-col items-center justify-center p-6">
    <div className="relative w-16 h-16">
      {/* Outer Ring */}
      <div className="absolute inset-0 rounded-full border-4 border-[var(--bg-surface-3)] opacity-30"></div>
      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[var(--text-accent)] animate-spin"></div>
      
      {/* Inner Ring */}
      <div className="absolute inset-3 rounded-full border-4 border-[var(--bg-surface-3)] opacity-30"></div>
      <div className="absolute inset-3 rounded-full border-4 border-transparent border-b-[var(--bg-interactive)] animate-spin [animation-duration:1.5s]"></div>
      
      {/* Center Icon */}
      <div className="absolute inset-0 flex items-center justify-center">
         <Icon name="sparkles" className="w-5 h-5 text-[var(--text-primary)] animate-pulse" />
      </div>
    </div>
    <p className="mt-4 text-sm font-semibold text-[var(--text-primary)] animate-pulse">{label}</p>
  </div>
);

// Reusable components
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
        <div>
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
                        <p>Nhấp hoặc kéo tệp vào đây</p>
                        <p className="text-xs">PNG, JPG, WEBP</p>
                    </div>
                )}
            </div>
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

interface PerspectiveSyncState {
    sourceImage: SourceImage | null;
    generatedPrompts: GeneratedPerspectivePrompts | null;
    isLoadingPrompts: boolean;
    generatedImages: Record<string, string[]>;
    isLoadingImages: Record<string, boolean>;
}

interface PerspectiveSyncUtilityProps {
    onBack?: () => void;
    onGenerationComplete?: (prompt: string, images: string[]) => void;
    state: PerspectiveSyncState;
    setState: (update: Partial<PerspectiveSyncState> | ((prev: PerspectiveSyncState) => Partial<PerspectiveSyncState>)) => void;
    modelConfig?: ModelConfig;
    onAdjustRequest: (imageUrl: string) => void;
}

const PromptSection: React.FC<{
    title: string;
    prompts: string[];
    state: PerspectiveSyncState;
    setState: (update: Partial<PerspectiveSyncState> | ((prev: PerspectiveSyncState) => Partial<PerspectiveSyncState>)) => void;
    onGenerate: (prompt: string) => void;
    onAdjustRequest: (imageUrl: string) => void;
}> = ({ title, prompts, state, setState, onGenerate, onAdjustRequest }) => {
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

    const handlePromptChange = (index: number, newText: string, category: keyof GeneratedPerspectivePrompts) => {
        if (!state.generatedPrompts) return;
        
        const newPromptsInCategory = [...state.generatedPrompts[category]];
        newPromptsInCategory[index] = newText;
        
        setState((prev) => ({
            ...prev,
            generatedPrompts: {
                ...prev.generatedPrompts!,
                [category]: newPromptsInCategory,
            }
        }));
    };
    
    const getCategoryKey = (): keyof GeneratedPerspectivePrompts => {
        if (title.includes("Trung Cảnh")) return 'trungCanh';
        if (title.includes("Cận Cảnh")) return 'canCanh';
        return 'noiThat';
    };

    return (
        <details open className="bg-[var(--bg-surface-2)]/50 p-4 rounded-lg">
            <summary className="font-semibold text-lg text-[var(--text-accent)] cursor-pointer list-inside">
                {title} ({prompts.length})
            </summary>
            <div className="space-y-4 mt-4">
                {prompts.map((prompt, index) => {
                    const isGenerating = state.isLoadingImages[prompt];
                    const generatedImages = state.generatedImages[prompt];
                    const category = getCategoryKey();

                    return (
                        <div key={`${category}-${index}`} className="bg-[var(--bg-surface-3)] p-3 rounded-lg">
                            <div className="flex items-start justify-between gap-3">
                                <textarea
                                    value={prompt}
                                    onChange={(e) => handlePromptChange(index, e.target.value, category)}
                                    className="w-full bg-[var(--bg-surface-1)] p-2 rounded-md h-20 resize-y text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none flex-grow"
                                    rows={3}
                                />
                                <button 
                                    onClick={() => onGenerate(prompt)} 
                                    disabled={isGenerating || Object.values(state.isLoadingImages).some(v => v)}
                                    className="w-32 flex-shrink-0 text-sm font-semibold px-3 py-1.5 rounded-md transition-colors flex items-center justify-center gap-1.5 bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-white disabled:bg-[var(--bg-disabled)] disabled:cursor-wait"
                                >
                                    {isGenerating ? (
                                        <><Icon name="sparkles" className="w-4 h-4 animate-spin" /><span>Đang tạo...</span></>
                                    ) : (
                                        <><Icon name="sparkles" className="w-4 h-4" /><span>Tạo Ảnh</span></>
                                    )}
                                </button>
                            </div>
                            {isGenerating && (
                                <div className="mt-3 fade-in-up">
                                    <ModernSpinner label="AI đang kiến tạo chi tiết..." />
                                </div>
                            )}
                             {!isGenerating && generatedImages && generatedImages.length > 0 && (
                                <div className="mt-3 grid grid-cols-2 gap-2 fade-in-up">
                                    {generatedImages.map((img, imgIndex) => (
                                        <div key={imgIndex} className="relative group aspect-square">
                                            <img src={img} alt={`Generated ${imgIndex + 1}`} className="w-full h-full object-cover rounded-md"/>
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 rounded-md">
                                                <button onClick={() => setFullscreenImage(img)} className="p-2 bg-white/20 rounded-full text-white hover:bg-white/40" title="Phóng to"><Icon name="arrows-expand" className="w-5 h-5"/></button>
                                                <button onClick={() => onAdjustRequest(img)} className="p-2 bg-white/20 rounded-full text-white hover:bg-white/40" title="Chỉnh màu"><Icon name="adjustments" className="w-5 h-5"/></button>
                                                <a href={img} download={`nbox-ai-perspective-${Date.now()}-${imgIndex}.png`} className="p-2 bg-white/20 rounded-full text-white hover:bg-white/40" title="Tải ảnh" onClick={(e) => e.stopPropagation()}><Icon name="download" className="w-5 h-5"/></a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            {fullscreenImage && <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />}
        </details>
    );
};


export const PerspectiveSyncUtility: React.FC<PerspectiveSyncUtilityProps> = ({ onBack, onGenerationComplete, state, setState, modelConfig, onAdjustRequest }) => {
    const { sourceImage, generatedPrompts, isLoadingPrompts } = state;

    const handleGeneratePrompts = async () => {
        if (!sourceImage) return;
        // Using functional state update to MERGE instead of replace
        // @ts-ignore - React Dispatch type mismatch workaround for partial update in App.tsx
        setState((prev: PerspectiveSyncState) => ({
            ...prev, 
            isLoadingPrompts: true, 
            generatedPrompts: null,
            generatedImages: {},
            isLoadingImages: {}
        }));
        try {
            const prompts = await generatePerspectivePrompts(sourceImage);
            // @ts-ignore
            setState((prev: PerspectiveSyncState) => ({ ...prev, generatedPrompts: prompts }));
        } catch (error) {
            console.error("Failed to generate perspective prompts:", error);
            alert(`Đã xảy ra lỗi khi tạo gợi ý: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            // @ts-ignore
            setState((prev: PerspectiveSyncState) => ({ ...prev, isLoadingPrompts: false }));
        }
    };

    const handleGenerateImages = async (prompt: string) => {
        if (!sourceImage) return;

        // @ts-ignore
        setState((prev: PerspectiveSyncState) => ({ 
            ...prev,
            isLoadingImages: { ...prev.isLoadingImages, [prompt]: true }
        }));
        
        try {
            // Use 'exterior' as a general type for this kind of freeform generation
            // Passed modelConfig for Pro model support (2K/4K)
            const images = await generateImages(sourceImage, prompt, 'exterior', 2, 'Auto', null, false, true, false, modelConfig);
            if (images && images.length > 0) {
                 // @ts-ignore
                 setState((prev: PerspectiveSyncState) => ({
                    ...prev,
                    generatedImages: { ...prev.generatedImages, [prompt]: images },
                }));
                if (onGenerationComplete) {
                    onGenerationComplete(prompt, images);
                }
            } else {
                throw new Error("AI did not return any images.");
            }
        } catch (error) {
            console.error("Failed to generate from prompt:", error);
            alert(`Đã xảy ra lỗi khi tạo ảnh: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            // @ts-ignore
            setState((prev: PerspectiveSyncState) => ({ 
                ...prev,
                isLoadingImages: { ...prev.isLoadingImages, [prompt]: false }
            }));
        }
    };

    // Safe setter that handles both function and object updates
    // This wrapper ensures the type compatibility with App.tsx's setState
    const safeSetState = (update: Partial<PerspectiveSyncState>) => {
        // @ts-ignore
        setState(prev => ({ ...prev, ...update }));
    };

    return (
        <div>
            {onBack && (
                <div className="flex justify-between items-center mb-6">
                    <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                        <Icon name="arrow-uturn-left" className="w-5 h-5" />
                        Quay Lại Danh Sách
                    </button>
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">Đồng Bộ</h2>
                </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 flex flex-col gap-8">
                    <Section title="1. Tải Lên Ảnh Gốc">
                        <ImageUpload
                            sourceImage={sourceImage}
                            onImageUpload={(img) => safeSetState({ sourceImage: img })}
                            onRemove={() => safeSetState({ sourceImage: null, generatedPrompts: null, generatedImages: {}, isLoadingImages: {} })}
                        />
                    </Section>
                    <button onClick={handleGeneratePrompts} disabled={isLoadingPrompts || !sourceImage} className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed">
                        <Icon name="sparkles" className="w-5 h-5" />
                        {isLoadingPrompts ? 'Đang Phân Tích...' : 'Phân Tích & Tạo Gợi Ý'}
                    </button>
                </div>
                <div className="lg:col-span-2">
                    <Section title="2. Gợi Ý Các Góc Chụp">
                        {isLoadingPrompts ? (
                            <ModernSpinner label="AI đang phân tích bối cảnh & kiến trúc..." />
                        ) : generatedPrompts ? (
                            <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-2">
                                <PromptSection title="Góc Trung Cảnh" prompts={generatedPrompts.trungCanh} state={state} setState={setState} onGenerate={handleGenerateImages} onAdjustRequest={onAdjustRequest} />
                                <PromptSection title="Góc Cận Cảnh Nghệ Thuật" prompts={generatedPrompts.canCanh} state={state} setState={setState} onGenerate={handleGenerateImages} onAdjustRequest={onAdjustRequest} />
                                <PromptSection title="Góc Nội Thất" prompts={generatedPrompts.noiThat} state={state} setState={setState} onGenerate={handleGenerateImages} onAdjustRequest={onAdjustRequest} />
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center text-center text-[var(--text-tertiary)] min-h-[400px]">
                                <Icon name="viewfinder" className="w-16 h-16 mx-auto mb-4" />
                                <p>Các gợi ý góc chụp sẽ xuất hiện ở đây.</p>
                            </div>
                        )}
                    </Section>
                </div>
            </div>
        </div>
    );
};
