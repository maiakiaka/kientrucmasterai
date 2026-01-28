import React, { useState, useEffect } from 'react';
import { Icon } from './icons';
import type { SourceImage, RenderHistoryItem, UtilitiesState, ModelConfig, MergeFurnitureState } from '../types';
import { generateMoodImages, generateVideo, generateImages } from '../services/geminiService';
import { InsertBuildingUtility } from './InsertBuildingUtility';
import { VirtualTourTab } from './VirtualTourTab';
import { MergeFurnitureTab } from './MergeFurnitureTab';
import { ColorizeFloorplanUtility } from './ColorizeFloorplanUtility';

// --- Reusable Components ---

const Section: React.FC<{ title: string; children: React.ReactNode; }> = ({ title, children }) => (
    <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl">
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">{title}</h2>
        {children}
    </div>
);

const ImageUpload: React.FC<{
    sourceImage: SourceImage | null;
    onImageUpload: (image: SourceImage) => void;
    onRemove: () => void;
    title?: string;
    heightClass?: string;
}> = ({ sourceImage, onImageUpload, onRemove, title, heightClass = 'h-48' }) => {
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

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(true);
    };

    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) processFile(file);
    };

    const handleRemove = (e: React.MouseEvent) => {
        e.stopPropagation();
        onRemove();
    }

    return (
        <div>
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center ${heightClass} mb-4 hover:border-[var(--border-interactive)] transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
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
                        <p>{title || 'Nhấp hoặc kéo tệp vào đây'}</p>
                        <p className="text-xs">PNG, JPG, WEBP</p>
                    </div>
                )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
        </div>
    );
};

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
  // Handle Escape key to close
  useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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

// --- Mood Board Utility ---
const dataUrlToSourceImage = (dataUrl: string): SourceImage | null => {
    const match = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (match && match[1] && match[2]) {
        return { mimeType: match[1], base64: match[2] };
    }
    return null;
}

const MoodBoardUtility: React.FC<{ 
    onBack: () => void;
    onEditRequest: (imageUrl: string) => void;
    onStartNewRenderFlow: (image: SourceImage) => void;
    onGenerationComplete: (prompt: string, images: string[]) => void;
    state: UtilitiesState['moodBoard'];
    setState: (update: Partial<UtilitiesState['moodBoard']>) => void;
    modelConfig?: ModelConfig;
}> = ({ onBack, onEditRequest, onStartNewRenderFlow, onGenerationComplete, state, setState, modelConfig }) => {
    const { sourceImage, results, isLoading } = state;
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

    const resultLabels = ["10 Giờ Sáng", "11 Giờ Trưa (Overcast)", "4 Giờ Chiều (Hoàng Hôn)", "6 Giờ Tối (Blue Hour)"];

    const handleGenerate = async () => {
        if (!sourceImage) return;
        setState({ isLoading: true, results: [] });
        try {
            const images = await generateMoodImages(sourceImage, modelConfig);
            if (images.length < 4) {
                throw new Error("AI did not return enough images. Please try again.");
            }
            setState({ results: images });
            onGenerationComplete("Tạo Mood Cho Render", images);
        } catch (error) {
            console.error("Failed to generate mood images:", error);
            alert(`Đã xảy ra lỗi khi tạo mood: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setState({ isLoading: false });
        }
    };
    
    const handleChangeAngle = (imageUrl: string) => {
        const imageSource = dataUrlToSourceImage(imageUrl);
        if (imageSource) {
            onStartNewRenderFlow(imageSource);
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                    <Icon name="arrow-uturn-left" className="w-5 h-5" />
                    Quay Lại Danh Sách
                </button>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">Tạo Mood Cho Render</h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                <div className="lg:col-span-1 flex flex-col gap-8">
                    <Section title="1. Tải Lên Ảnh Sketch">
                        <ImageUpload
                            sourceImage={sourceImage}
                            onImageUpload={(img) => setState({ sourceImage: img })}
                            onRemove={() => setState({ sourceImage: null, results: [] })}
                        />
                    </Section>
                    <button
                        onClick={handleGenerate}
                        disabled={isLoading || !sourceImage}
                        className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
                    >
                        <Icon name="sparkles" className="w-5 h-5" />
                        {isLoading ? 'Đang Tạo Moods...' : 'Tạo 4 Moods'}
                    </button>
                </div>
                <div className="lg:col-span-2">
                    <Section title="2. Kết Quả">
                        <div className="w-full min-h-[220px] lg:min-h-[300px]">
                            {isLoading ? (
                                <div className="grid grid-cols-4 gap-4">
                                    {Array.from({ length: 4 }).map((_, index) => (
                                        <div key={index} className="aspect-video bg-[var(--bg-surface-2)] rounded-lg animate-pulse"></div>
                                    ))}
                                </div>
                            ) : results.length > 0 ? (
                                <div className="grid grid-cols-2 gap-4">
                                    {results.map((img, index) => (
                                        <div key={index} className="relative group aspect-video bg-[var(--bg-surface-2)] rounded-lg overflow-hidden">
                                            <img src={img} alt={resultLabels[index]} className="w-full h-full object-cover" />
                                            <div className="absolute bottom-0 left-0 right-0 bg-black/60 p-2 rounded-b-lg">
                                                <p className="text-white text-sm font-semibold text-center">{resultLabels[index]}</p>
                                            </div>
                                            <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20">
                                                <button onClick={() => setFullscreenImage(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Xem Toàn Màn Hình">
                                                    <Icon name="arrows-expand" className="w-4 h-4" />
                                                    <span>Phóng To</span>
                                                </button>
                                                <button onClick={() => onEditRequest(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh Sửa Ảnh Này">
                                                    <Icon name="pencil" className="w-4 h-4" />
                                                    <span>Sửa</span>
                                                </button>
                                                <button onClick={() => handleChangeAngle(img)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Đổi Góc Chụp Ảnh Này">
                                                    <Icon name="viewfinder" className="w-4 h-4" />
                                                    <span>Đổi Góc</span>
                                                </button>
                                                <a href={img} download={`nbox-ai-mood-${resultLabels[index].replace(/\s/g, '_')}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" aria-label="Tải ảnh" title="Tải ảnh">
                                                    <Icon name="download" className="w-4 h-4" />
                                                    <span>Tải</span>
                                                </a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center text-[var(--text-tertiary)] h-full">
                                    <Icon name="sun" className="w-16 h-16 mx-auto mb-4" />
                                    <p>4 kết quả render sẽ xuất hiện ở đây.</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
            {fullscreenImage && (
                <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)}/>
            )}
        </div>
    );
};

// --- Video Utility ---
const VideoUtility: React.FC<{
    onBack: () => void;
    state: UtilitiesState['video'];
    setState: (update: Partial<UtilitiesState['video']>) => void;
}> = ({ onBack, state, setState }) => {
    const { sourceImage, prompt, generatedVideoUrl, isGenerating, status } = state;
    
    const videoAnglePrompts = [
        "Panorama xoay 360 độ", "Pan sang trái", "Pan sang phải",
        "Chuyển cảnh dolly in", "Chuyển cảnh dolly out", "Tilt dọc từ trên xuống",
        "Tilt từ dưới lên toàn cảnh", "Fly-through đi xuyên không gian",
        "Track theo đối tượng di chuyển", "Chuyển cảnh timelapse ngày sang đêm",
        "Fade chuyển cảnh từ ngoài vào trong", "Camera rút lùi để lộ toàn cảnh"
    ];
    const selectCommonStyles = "w-full bg-[var(--bg-surface-3)] p-3 rounded-md text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none appearance-none";

    const handleVideoGeneration = async () => {
        if (!prompt) {
            alert("Vui lòng nhập mô tả cho video.");
            return;
        }
        setState({ isGenerating: true, generatedVideoUrl: null, status: '' });

        try {
            const videoUrl = await generateVideo(
                prompt,
                sourceImage,
                (newStatus) => setState({ status: newStatus })
            );

            if (videoUrl) {
                setState({ generatedVideoUrl: videoUrl });
            } else {
                throw new Error("Video generation did not return a URL.");
            }
        } catch (error) {
            console.error("Video generation failed:", error);
            const errorMessage = `Lỗi: ${error instanceof Error ? error.message : String(error)}`;
            alert(`Đã xảy ra lỗi khi tạo video. Vui lòng thử lại. ${errorMessage}`);
            setState({ status: errorMessage });
        } finally {
            setState({ isGenerating: false });
        }
    };

    const handleVideoAnglePresetSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        if (value) {
            setState({ prompt: (prompt.trim().length > 0 ? `${prompt.trim()}, ${value}` : value) });
            e.target.value = ""; // Reset dropdown to placeholder
        }
    };

    return (
        <div>
             <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                    <Icon name="arrow-uturn-left" className="w-5 h-5" />
                    Quay Lại Danh Sách
                </button>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">Tạo Video</h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-1 flex flex-col gap-8">
                  <Section title="1. Tải Lên Ảnh Gốc (Tùy chọn)">
                      <ImageUpload sourceImage={sourceImage} onImageUpload={(img) => setState({ sourceImage: img })} onRemove={() => setState({ sourceImage: null })} />
                  </Section>
                  <Section title="2. Mô Tả Video">
                      <div className="space-y-4">
                          <textarea value={prompt} onChange={(e) => setState({ prompt: e.target.value })} placeholder="Ví dụ: fly-through animation..." className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-32 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"/>
                          <select onChange={handleVideoAnglePresetSelect} defaultValue="" className={`${selectCommonStyles} pr-10`} style={{backgroundImage: 'var(--select-arrow-svg)', backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em'}}>
                              <option value="" disabled>Chọn một góc quay có sẵn...</option>
                              {videoAnglePrompts.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                          <button onClick={handleVideoGeneration} disabled={isGenerating || !prompt} className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed">
                              <Icon name="sparkles" className="w-5 h-5" /> {isGenerating ? 'Đang Tạo Video...' : 'Tạo Video'}
                          </button>
                      </div>
                  </Section>
              </div>
              <div className="lg:col-span-2">
                  <Section title="Kết Quả Video">
                      <div className="w-full aspect-video bg-black/20 rounded-lg flex items-center justify-center min-h-[400px] relative">
                          {isGenerating ? (<div className="flex flex-col items-center justify-center text-center p-4"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-100"></div><p className="mt-4 font-semibold text-sm text-slate-200">AI đang tạo video của bạn...</p><p className="mt-2 text-xs text-slate-400 max-w-xs">{status}</p></div>) : generatedVideoUrl ? (<video src={generatedVideoUrl} controls autoPlay loop className="w-full h-full object-contain rounded-md"/>) : (<div className="text-center text-[var(--text-tertiary)]"><Icon name="film" className="w-16 h-16 mx-auto mb-4" /><p>Video được tạo sẽ xuất hiện ở đây.</p></div>)}
                      </div>
                      {generatedVideoUrl && !isGenerating && (<div className="mt-4 flex justify-center"><a href={generatedVideoUrl} download={`nbox-ai-video-${Date.now()}.mp4`} className="bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-6 rounded transition-colors flex items-center justify-center gap-2"><Icon name="download" className="w-5 h-5" /> Tải Video Về</a></div>)}
                  </Section>
              </div>
            </div>
        </div>
    );
};

// --- Map to 3D Utility ---
const MapTo3DUtility: React.FC<{ 
    onBack: () => void;
    onGenerationComplete: (prompt: string, images: string[]) => void;
    state: UtilitiesState['mapTo3D'];
    setState: (update: Partial<UtilitiesState['mapTo3D']>) => void;
    modelConfig?: ModelConfig;
}> = ({ onBack, onGenerationComplete, state, setState, modelConfig }) => {
    const { sourceImage, resultImage, isLoading, customPrompt } = state;

    const handleGenerate = async () => {
        if (!sourceImage) return;
        setState({ isLoading: true, resultImage: null });

        const engineeredPrompt = `You are an expert 3D architectural visualizer. Your task is to transform the provided Google Maps satellite/2D image into a photorealistic 3D aerial render. Use the map image as a strict guide for the layout of roads, buildings, and green spaces. Extrude the building footprints to create realistic structures. Populate the scene with appropriate trees, vehicles, and environmental details consistent with the location shown on the map. The final image should be a beautiful, convincing aerial photograph of the area. The user's specific request is: "${customPrompt || 'Create a standard daytime render.'}".`;

        try {
            const images = await generateImages(sourceImage, engineeredPrompt, 'exterior', 1, '16:9', null, false, true, false, modelConfig);
            if (images && images.length > 0) {
                const imageUrl = images[0];
                setState({ resultImage: imageUrl });
                onGenerationComplete(engineeredPrompt, images);
            } else {
                throw new Error("AI did not return an image.");
            }
        } catch (error) {
            console.error("Failed to generate 3D map view:", error);
            alert(`Đã xảy ra lỗi khi tạo phối cảnh: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setState({ isLoading: false });
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                    <Icon name="arrow-uturn-left" className="w-5 h-5" />
                    Quay Lại Danh Sách
                </button>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">Google Map sang Phối Cảnh 3D</h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 flex flex-col gap-8">
                    <Section title="1. Tải Lên Ảnh Chụp Google Map">
                        <ImageUpload
                            sourceImage={sourceImage}
                            onImageUpload={(img) => setState({ sourceImage: img })}
                            onRemove={() => setState({ sourceImage: null, resultImage: null })}
                        />
                    </Section>
                    <Section title="2. Tùy Chỉnh (Tùy chọn)">
                        <textarea
                            value={customPrompt}
                            onChange={(e) => setState({ customPrompt: e.target.value })}
                            placeholder="Ví dụ: render vào buổi hoàng hôn, thêm nhiều cây xanh, phong cách hiện đại..."
                            className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-24 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                        />
                    </Section>
                    <button
                        onClick={handleGenerate}
                        disabled={isLoading || !sourceImage}
                        className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
                    >
                        <Icon name="sparkles" className="w-5 h-5" />
                        {isLoading ? 'Đang Chuyển Đổi...' : 'Tạo Phối Cảnh 3D'}
                    </button>
                </div>
                <div className="lg:col-span-2">
                    <Section title="3. Kết Quả">
                        <div className="w-full aspect-video bg-black/20 rounded-lg flex items-center justify-center min-h-[400px] lg:min-h-[550px]">
                            {isLoading ? (
                               <div className="flex flex-col items-center justify-center text-center p-4">
                                   <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-100"></div>
                                   <p className="mt-4 font-semibold text-sm text-slate-200">AI đang xử lý, vui lòng chờ...</p>
                               </div>
                            ) : resultImage ? (
                                <img src={resultImage} alt="3D Map View" className="max-w-full max-h-full object-contain rounded-md" />
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center text-[var(--text-tertiary)] h-full">
                                    <Icon name="arrows-expand" className="w-16 h-16 mx-auto mb-4" />
                                    <p>Kết quả phối cảnh 3D sẽ xuất hiện ở đây.</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
        </div>
    );
};


// --- Main Utilities Tab Component ---
interface UtilitiesTabProps {
  state: UtilitiesState;
  setState: React.Dispatch<React.SetStateAction<UtilitiesState>>;
  onEditRequest: (imageUrl: string) => void;
  onStartNewRenderFlow: (image: SourceImage) => void;
  history: RenderHistoryItem[];
  onClearHistory: () => void;
  onGenerationComplete: (prompt: string, images: string[]) => void;
  initialUtility: string | null;
  setInitialUtility: (utility: string | null) => void;
  modelConfig?: ModelConfig;
  onAdjustRequest: (imageUrl: string) => void;
  mergeFurnitureState: MergeFurnitureState;
  setMergeFurnitureState: React.Dispatch<React.SetStateAction<MergeFurnitureState>>;
  onMergeFurnitureGenerationComplete: (prompt: string, images: string[]) => void;
}

export const UtilitiesTab: React.FC<UtilitiesTabProps> = ({ 
  state,
  setState,
  onEditRequest,
  onStartNewRenderFlow,
  history,
  onClearHistory,
  onGenerationComplete,
  initialUtility,
  setInitialUtility,
  modelConfig,
  onAdjustRequest,
  mergeFurnitureState,
  setMergeFurnitureState,
  onMergeFurnitureGenerationComplete
}) => {
  const [activeUtility, setActiveUtility] = useState<string | null>(null);

  useEffect(() => {
    if (initialUtility) setActiveUtility(initialUtility);
  }, [initialUtility]);

  const handleUtilitySelect = (utility: string) => {
    setActiveUtility(utility);
    setInitialUtility(null);
  };

  const clearUtilitiesHistory = () => {
    if (window.confirm('Bạn có chắc muốn xóa toàn bộ lịch sử tiện ích?')) {
      onClearHistory();
    }
  };

  const utilities: { id: string, name: string, icon: string, description: string, disabled?: boolean }[] = [
    { id: 'mood_board', name: 'Tạo Mood Cho Render', icon: 'sun', description: 'Tải lên ảnh sketch, AI sẽ tự động tạo 4 phiên bản render với các mood ánh sáng khác nhau (sáng, trưa, chiều, tối).' },
    { id: 'map_to_3d', name: 'Google Map sang Phối Cảnh 3D', icon: 'arrows-expand', description: 'Tải lên ảnh chụp màn hình Google Map, AI sẽ biến nó thành phối cảnh 3D trên không.' },
    { id: 'insert_building', name: 'Chèn công trình vào hiện trạng', icon: 'home', description: 'Tải lên ảnh hiện trạng và ảnh công trình, AI sẽ tự động ghép chúng lại một cách chân thực.' },
    { id: 'virtual_tour', name: 'Tham Quan Ảo', icon: 'cursor-arrow-rays', description: 'Tải lên ảnh render 3D và di chuyển camera (pan, zoom, orbit) để khám phá không gian.' },
    { id: 'merge_furniture', name: 'Ghép Nội Thất', icon: 'home', description: 'Tải lên ảnh phòng trống và ảnh đồ nội thất, AI sẽ ghép chúng lại chân thực.' },
    { id: 'colorize_floorplan', name: 'Đổ màu Floorplan', icon: 'brush', description: 'Tô màu và thêm chất liệu cho bản vẽ mặt bằng đen trắng theo các phong cách khác nhau.' },
  ];

  // ✅ 1) Không return sớm nữa — gom vào mainContent
  let mainContent: React.ReactNode = null;

  if (!activeUtility) {
    mainContent = (
      <div>
        <Section title="Danh Sách Tiện Ích">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {utilities.map(utility => (
              <button 
                key={utility.id}
                onClick={() => !utility.disabled && handleUtilitySelect(utility.id)}
                disabled={utility.disabled}
                className={`relative bg-[var(--bg-surface-2)] p-6 rounded-xl text-left border border-[var(--border-2)] transition-all duration-300 group min-h-[16rem] flex flex-col items-center justify-center text-center ${
                  utility.disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-[var(--border-interactive)] hover:bg-[var(--bg-surface-3)]'
                }`}
              >
                {utility.disabled && (
                  <span className="absolute top-3 right-3 bg-amber-500 text-black text-xs font-bold px-2 py-1 rounded-full z-10">
                    Sắp ra mắt
                  </span>
                )}
                <div className="flex flex-col items-center gap-4 mb-3">
                  <div className={`p-4 bg-[var(--bg-surface-3)] rounded-full border border-[var(--border-2)] transition-all duration-300 ${
                    !utility.disabled && 'group-hover:bg-[var(--bg-interactive)]/20 group-hover:border-[var(--border-interactive)]'
                  }`}>
                    <Icon name={utility.icon} className="w-8 h-8 text-[var(--text-primary)]" />
                  </div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">{utility.name}</h3>
                </div>
                <p className="text-sm text-[var(--text-secondary)] mt-auto">{utility.description}</p>
              </button>
            ))}
          </div>
        </Section>
      </div>
    );
  } else {
    switch (activeUtility) {
      case 'mood_board':
        mainContent = (
          <MoodBoardUtility 
            onBack={() => setActiveUtility(null)} 
            onEditRequest={onEditRequest} 
            onStartNewRenderFlow={onStartNewRenderFlow} 
            onGenerationComplete={onGenerationComplete}
            state={state.moodBoard}
            setState={(update) => setState(prev => ({...prev, moodBoard: {...prev.moodBoard, ...update}}))}
            modelConfig={modelConfig}
          />
        );
        break;

      case 'create_video':
        mainContent = (
          <VideoUtility 
            onBack={() => setActiveUtility(null)} 
            state={state.video}
            setState={(update) => setState(prev => ({...prev, video: {...prev.video, ...update}}))}
          />
        );
        break;

      case 'map_to_3d':
        mainContent = (
          <MapTo3DUtility
            onBack={() => setActiveUtility(null)}
            onGenerationComplete={onGenerationComplete}
            state={state.mapTo3D}
            setState={(update) => setState(prev => ({...prev, mapTo3D: {...prev.mapTo3D, ...update}}))}
            modelConfig={modelConfig}
          />
        );
        break;

      case 'insert_building':
        mainContent = (
          <InsertBuildingUtility
            onBack={() => setActiveUtility(null)}
            onGenerationComplete={onGenerationComplete}
            state={state.insertBuilding}
            setState={(update) => setState(prev => ({...prev, insertBuilding: {...prev.insertBuilding, ...update}}))}
            modelConfig={modelConfig}
          />
        );
        break;

      case 'virtual_tour':
        mainContent = (
          <VirtualTourTab
            state={state.virtualTour}
            setState={(update) => setState(prev => {
              const prevVirtualTour = prev.virtualTour;
              const newVirtualTour = typeof update === 'function'
                ? (update as any)(prevVirtualTour)
                : update;
              return { ...prev, virtualTour: { ...prevVirtualTour, ...newVirtualTour } };
            })}
            onBack={() => setActiveUtility(null)}
            setImageForEditing={(img) => onEditRequest(`data:${img?.mimeType};base64,${img?.base64}`)}
            onCreateVideoRequest={(url) => { 
              setActiveUtility('create_video'); 
              setState(prev => ({...prev, video: {...prev.video, sourceImage: dataUrlToSourceImage(url)}}));
            }}
            modelConfig={modelConfig || { usePro: false, resolution: '2K' }}
          />
        );
        break;

      case 'merge_furniture':
        mainContent = (
          <MergeFurnitureTab
            state={mergeFurnitureState}
            setState={setMergeFurnitureState}
            onGenerationComplete={onGenerationComplete}
            modelConfig={modelConfig || { usePro: false, resolution: '2K' }}
            onAdjustRequest={onAdjustRequest}
            onBack={() => setActiveUtility(null)}
          />
        );
        break;

      case 'colorize_floorplan':
        mainContent = (
          <ColorizeFloorplanUtility
            onBack={() => setActiveUtility(null)}
            onGenerationComplete={onGenerationComplete}
            state={state.colorizeFloorplan}
            setState={(update) => setState(prev => ({...prev, colorizeFloorplan: {...prev.colorizeFloorplan, ...update}}))}
            modelConfig={modelConfig || { usePro: false, resolution: '2K' }}
            onAdjustRequest={onAdjustRequest}
            onEditRequest={onEditRequest}
          />
        );
        break;

      default:
        mainContent = null;
    }
  }
 
  return (
    <div className="flex flex-col gap-8 min-h-[calc(100vh-220px)]">

      {mainContent}

      <div className="mt-auto">
        <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Icon name="clock" className="w-5 h-5" />
              Lịch Sử Tiện Ích
            </h2>
            {history.length > 0 && (
              <button
                onClick={clearUtilitiesHistory}
                className="text-[var(--text-danger)] hover:text-[var(--text-danger-hover)] text-sm font-semibold flex items-center gap-1"
              >
                <Icon name="trash" className="w-4 h-4" />
                Xóa
              </button>
            )}
          </div>

        {history.length > 0 ? (
          <div className="overflow-x-auto pb-2 custom-scrollbar">
            <div className="flex gap-4 w-max">
              {history.map((item) => (
                <div
                  key={item.id}
                  onClick={() => item.images && item.images.length > 0 && onEditRequest(item.images[0])}
                  className="w-[260px] flex-shrink-0 bg-[var(--bg-surface-2)] border border-[var(--border-2)] rounded-lg p-3 hover:bg-[var(--bg-surface-3)] transition-colors cursor-pointer group"
                >
                  <div className="mb-3">
                    {(() => {
                        const imgs = item.images ?? [];
                        const hero = imgs[0];
                        const more = Math.max(0, imgs.length - 1);

                        if (!hero) {
                             return (
                                <div className="w-full h-[150px] rounded-lg bg-black/20 flex items-center justify-center text-xs text-[var(--text-tertiary)]">
                                  No image
                                </div>
                              );
                        }

                        return (
                            <div className="relative w-full h-[150px] rounded-lg overflow-hidden bg-black/20">
                                <img
                                  src={hero}
                                  alt="History thumbnail"
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />

                                {more > 0 && (
                                  <div className="absolute top-2 left-2 px-2 py-1 rounded-md text-[11px] font-bold bg-black/60 text-white">
                                    +{more}
                                  </div>
                                )}

                                <div className="absolute bottom-2 right-2 px-2 py-1 rounded-md text-[10px] bg-black/50 text-white opacity-80">
                                  {imgs.length} ảnh
                                </div>
                            </div>
                        )
                    })()}
                  </div>

                  <div className="flex justify-between items-start">
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 flex-grow mr-2" title={item.prompt}>
                      {item.prompt}
                    </p>
                    <span className="text-[10px] text-[var(--text-tertiary)] whitespace-nowrap">
                      {item.timestamp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--text-tertiary)] text-center py-4">
            Chưa có lịch sử tiện ích.
          </p>
        )}
        </div>
      </div>
    </div>
  );
};