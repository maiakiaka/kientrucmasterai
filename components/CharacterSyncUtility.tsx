
import React, { useState, useRef } from 'react';
import { Icon } from './icons';
import type { SourceImage, UtilitiesState, ModelConfig } from '../types';
import { addCharacterToScene, generateImageFromText } from '../services/geminiService';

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


const SceneUploader: React.FC<{
    images: SourceImage[];
    prompts: Record<number, string>;
    onImagesUpload: (images: SourceImage[]) => void;
    onRemove: (index: number) => void;
    onPromptChange: (index: number, text: string) => void;
}> = ({ images, prompts, onImagesUpload, onRemove, onPromptChange }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const processFiles = (files: FileList) => {
        const imageFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
        if (imageFiles.length === 0) {
            alert('Vui lòng tải lên tệp ảnh hợp lệ (PNG, JPG, WEBP).');
            return;
        }

        const newImages: SourceImage[] = [];
        let processedCount = 0;

        imageFiles.forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = (e.target?.result as string).split(',')[1];
                if (base64) {
                    newImages.push({ base64, mimeType: file.type });
                }
                processedCount++;
                if (processedCount === imageFiles.length) {
                    onImagesUpload([...images, ...newImages]);
                }
            };
            reader.readAsDataURL(file);
        });
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            processFiles(event.target.files);
        }
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDraggingOver(true); };
    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDraggingOver(false); };
    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
        if (event.dataTransfer.files) {
            processFiles(event.dataTransfer.files);
        }
    };

    return (
        <div>
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-4 min-h-[12rem] mb-4 hover:border-[var(--border-interactive)] transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
            >
                {images.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {images.map((image, index) => (
                            <div key={index} className="space-y-2">
                                <div className="relative group aspect-square">
                                    <img src={`data:${image.mimeType};base64,${image.base64}`} alt={`Scene ${index + 1}`} className="w-full h-full object-cover rounded-md" />
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onRemove(index); }}
                                        className="absolute top-1 right-1 bg-black/60 rounded-full text-white hover:bg-black/80 p-0.5 transition-colors opacity-0 group-hover:opacity-100 z-10"
                                    >
                                        <Icon name="x-circle" className="w-5 h-5" />
                                    </button>
                                </div>
                                <textarea
                                    value={prompts[index] || ''}
                                    onChange={(e) => onPromptChange(index, e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    placeholder="Hành động/Trang phục..."
                                    className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-16 resize-none text-xs focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                                />
                            </div>
                        ))}
                         <div
                            onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                            className="flex flex-col items-center justify-center aspect-square border-2 border-dashed border-[var(--border-2)] rounded-md text-[var(--text-secondary)] hover:border-[var(--border-interactive)] hover:text-[var(--text-primary)] transition-colors"
                         >
                            <Icon name="photo" className="w-8 h-8"/>
                            <span className="text-xs mt-1">Thêm ảnh</span>
                         </div>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center text-center text-[var(--text-secondary)] pointer-events-none min-h-[10rem]">
                        <Icon name="photo" className="w-10 h-10 mb-2" />
                        <p>Nhấp hoặc kéo các ảnh bối cảnh vào đây</p>
                        <p className="text-xs">Bạn có thể chọn nhiều ảnh cùng lúc</p>
                    </div>
                )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" multiple />
        </div>
    );
};

interface CharacterSyncUtilityProps {
    onBack?: () => void;
    onGenerationComplete: (prompt: string, images: string[]) => void;
    state: UtilitiesState['characterSync'];
    setState: (update: Partial<UtilitiesState['characterSync']>) => void;
    modelConfig?: ModelConfig;
}

export const CharacterSyncUtility: React.FC<CharacterSyncUtilityProps> = ({ onBack, onGenerationComplete, state, setState, modelConfig }) => {
    const { sceneImages, characterImage, characterPrompt, characterInputMethod, results, isLoading, statusMessage, isGeneratingCharacter, scenePrompts } = state;
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

    // Helper to determine aspect ratio using closest-match logic
    const determineAspectRatio = (image: SourceImage): Promise<string> => {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const ratio = img.width / img.height;
                // Supported ratios by Imagen model
                const supported = [
                    { id: '1:1', val: 1 },
                    { id: '16:9', val: 16/9 },
                    { id: '9:16', val: 9/16 },
                    { id: '4:3', val: 4/3 },
                    { id: '3:4', val: 3/4 },
                ];
                
                // Find closest standard ratio
                const closest = supported.reduce((prev, curr) => {
                    return (Math.abs(curr.val - ratio) < Math.abs(prev.val - ratio) ? curr : prev);
                });
                
                resolve(closest.id);
            };
            img.onerror = () => resolve('9:16'); // Fallback default
            img.src = `data:${image.mimeType};base64,${image.base64}`;
        });
    };

    const handleGenerateCharacter = async () => {
        if (!characterPrompt) {
            alert("Vui lòng nhập mô tả nhân vật.");
            return;
        }
        setState({ ...state, isGeneratingCharacter: true, characterImage: null });
        try {
            // Determine aspect ratio based on the first scene image
            let targetAspectRatio = '9:16'; // Default to Portrait if no scene is provided
            if (sceneImages.length > 0) {
                targetAspectRatio = await determineAspectRatio(sceneImages[0]);
            }

            // Request image generation with the analyzed aspect ratio
            const result = await generateImageFromText(`photorealistic full body shot of ${characterPrompt}, plain white background`, targetAspectRatio, modelConfig);
            if (result) {
                const source = {
                    base64: result.split(',')[1],
                    mimeType: result.match(/data:(image\/[a-z]+);/)?.[1] || 'image/jpeg'
                };
                setState({ ...state, characterImage: source, isGeneratingCharacter: false });
            }
        } catch (e) {
            console.error(e);
            alert("Không thể tạo nhân vật.");
            setState({ ...state, isGeneratingCharacter: false });
        }
    };

    const handleStartSync = async () => {
        if (sceneImages.length === 0) {
            alert("Vui lòng tải lên ít nhất một ảnh bối cảnh.");
            return;
        }
        if (!characterImage) {
            alert("Vui lòng tải lên hoặc tạo một nhân vật.");
            return;
        }
        
        setState({ ...state, isLoading: true, results: {} });

        const allResults: string[] = [];
        let currentResults: Record<number, string> = {};
        
        for (let i = 0; i < sceneImages.length; i++) {
            setState({ ...state, isLoading: true, statusMessage: `Đang xử lý ảnh ${i + 1}/${sceneImages.length}...`, results: currentResults });
            try {
                const scenePrompt = scenePrompts[i];
                const result = await addCharacterToScene(sceneImages[i], characterImage, scenePrompt, modelConfig);
                if (result) {
                    currentResults[i] = result;
                    allResults.push(result);
                }
            } catch (e) {
                console.error(`Failed on image ${i}:`, e);
                // Continue to next image
            }
        }
        
        setState({ ...state, isLoading: false, results: currentResults, statusMessage: `Hoàn tất! Đã xử lý ${allResults.length} ảnh.` });
        if (allResults.length > 0) {
            onGenerationComplete("Đồng bộ nhân vật", allResults);
        }
    };

    const handlePromptChange = (index: number, text: string) => {
        setState({
            ...state,
            scenePrompts: {
                ...state.scenePrompts,
                [index]: text,
            },
        });
    };
    
    const handleRemoveScene = (indexToRemove: number) => {
        const newImages = sceneImages.filter((_, i) => i !== indexToRemove);
        
        const currentPrompts = state.scenePrompts;
        const newScenePrompts: Record<number, string> = {};
        let newIdx = 0;
        for (let oldIdx = 0; oldIdx < sceneImages.length; oldIdx++) {
            if (oldIdx !== indexToRemove) {
                if (currentPrompts[oldIdx]) {
                    newScenePrompts[newIdx] = currentPrompts[oldIdx];
                }
                newIdx++;
            }
        }

        setState({ ...state, sceneImages: newImages, scenePrompts: newScenePrompts });
    };

    return (
        <div>
            {onBack && (
                <div className="flex justify-between items-center mb-6">
                    <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                        <Icon name="arrow-uturn-left" className="w-5 h-5" />
                        Quay Lại Danh Sách
                    </button>
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">Đồng Bộ Nhân Vật</h2>
                </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 flex flex-col gap-8">
                    <Section title="1. Tải Lên Các Bối Cảnh">
                        <SceneUploader
                            images={sceneImages}
                            prompts={scenePrompts}
                            onImagesUpload={(imgs) => setState({ ...state, sceneImages: imgs })}
                            onRemove={handleRemoveScene}
                            onPromptChange={handlePromptChange}
                        />
                    </Section>
                    <Section title="2. Cung Cấp Nhân Vật">
                        <div className="flex justify-center items-center gap-2 p-1.5 bg-[var(--bg-surface-2)]/50 rounded-full w-full mx-auto mb-4">
                            <button onClick={() => setState({ ...state, characterInputMethod: 'upload' })} className={`px-5 py-2 w-full text-sm font-semibold rounded-full transition-colors ${characterInputMethod === 'upload' ? 'bg-[var(--bg-surface-3)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>Tải Lên Ảnh</button>
                            <button onClick={() => setState({ ...state, characterInputMethod: 'prompt' })} className={`px-5 py-2 w-full text-sm font-semibold rounded-full transition-colors ${characterInputMethod === 'prompt' ? 'bg-[var(--bg-surface-3)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>Tạo Từ Prompt</button>
                        </div>

                        {characterInputMethod === 'upload' ? (
                            <ImageUpload
                                sourceImage={characterImage}
                                onImageUpload={(img) => setState({ ...state, characterImage: img })}
                                onRemove={() => setState({ ...state, characterImage: null })}
                                heightClass="h-40"
                            />
                        ) : (
                            <div className="space-y-3">
                                <textarea
                                    value={characterPrompt}
                                    onChange={(e) => setState({ ...state, characterPrompt: e.target.value })}
                                    placeholder="Ví dụ: một cô gái trẻ Việt Nam, tóc dài, mặc áo dài trắng..."
                                    className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-24 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                                />
                                <button onClick={handleGenerateCharacter} disabled={isGeneratingCharacter} className="w-full bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)] font-semibold py-2 px-2 rounded transition-colors text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-wait">
                                    {isGeneratingCharacter ? 'Đang tạo...' : 'Tạo nhân vật'}
                                </button>
                                {isGeneratingCharacter && <div className="flex justify-center"><div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[var(--text-primary)]"></div></div>}
                                {characterImage && !isGeneratingCharacter && (
                                     <div className="relative group h-80 flex justify-center bg-[var(--bg-surface-2)] rounded-lg p-2">
                                        <img src={`data:${characterImage.mimeType};base64,${characterImage.base64}`} alt="Generated character" className="h-full w-auto object-contain rounded-md shadow-md" />
                                     </div>
                                )}
                            </div>
                        )}
                    </Section>
                    <button
                        onClick={handleStartSync}
                        disabled={isLoading || sceneImages.length === 0 || !characterImage}
                        className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
                    >
                        <Icon name="sparkles" className="w-5 h-5" />
                        {isLoading ? 'Đang Xử Lý...' : 'Bắt Đầu Đồng Bộ'}
                    </button>
                </div>
                <div className="lg:col-span-2">
                    <Section title="3. Kết Quả">
                        <div className="w-full min-h-[400px] lg:min-h-[550px]">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center text-center p-4 h-full">
                                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-100"></div>
                                    <p className="mt-4 font-semibold text-sm text-slate-200">{statusMessage || 'Đang xử lý...'}</p>
                                </div>
                            ) : Object.keys(results).length > 0 ? (
                                <div className="grid grid-cols-2 gap-4">
                                    {Object.entries(results).map(([index, img]) => (
                                        <div key={index} className="relative group aspect-square bg-[var(--bg-surface-2)] rounded-lg overflow-hidden">
                                            <img src={img} alt={`Result ${index}`} className="w-full h-full object-cover" />
                                            <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20">
                                                <button onClick={() => setFullscreenImage(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Phóng To">
                                                    <Icon name="arrows-expand" className="w-4 h-4" />
                                                </button>
                                                <a href={img} download={`nbox-ai-char-sync-${index}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tải">
                                                    <Icon name="download" className="w-4 h-4" />
                                                </a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center text-[var(--text-tertiary)] min-h-[400px]">
                                    <Icon name="users" className="w-16 h-16 mx-auto mb-4" />
                                    <p>Kết quả đồng bộ sẽ xuất hiện ở đây.</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
            {fullscreenImage && <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />}
        </div>
    );
};
