
import React, { useState, useCallback } from 'react';
import { Icon } from './icons';
import { generateVirtualTourImage, TourMoveType } from '../services/geminiService';
import type { SourceImage, VirtualTourState, ModelConfig } from '../types';

// Reusable components for this tab to keep it self-contained
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-[var(--bg-surface-1)] backdrop-blur-md border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl">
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
        alert("Vui lòng tải lên một tệp ảnh hợp lệ (PNG, JPG, WEBP).");
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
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
    if (file) {
      processFile(file);
    }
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
        className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-48 mb-4 hover:border-[var(--border-interactive)] transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
        onClick={() => fileInputRef.current?.click()}
      >
        {sourceImage ? (
          <>
            <img src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} alt="Source" className="max-h-full max-w-full object-contain rounded" />
            <button
                onClick={handleRemove}
                className="absolute top-1 right-1 bg-black/50 rounded-full text-white hover:bg-black/80 p-0.5 transition-colors opacity-0 group-hover:opacity-100 z-10"
                aria-label="Remove source image"
            >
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
      <button
        onClick={() => fileInputRef.current?.click()}
        className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-2 px-4 rounded transition-colors"
      >
        {sourceImage ? 'Đổi Ảnh Khác' : 'Tải Lên Ảnh'}
      </button>
    </div>
  );
};

const ControlButton: React.FC<{ icon: string; label: string; onClick: () => void; disabled: boolean; title: string; }> = ({ icon, label, onClick, disabled, title }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        className="flex flex-col items-center justify-center gap-1.5 p-3 bg-[var(--bg-surface-2)] rounded-lg hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full h-full aspect-square"
        title={title}
    >
        <Icon name={icon} className="w-8 h-8"/>
        <span className="text-xs font-semibold">{label}</span>
    </button>
);

const FullscreenModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface-4)]/80 backdrop-blur-lg border border-[var(--border-1)] rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col relative" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="absolute -top-4 -right-4 bg-[var(--bg-interactive)] text-white rounded-full p-2 hover:bg-[var(--bg-interactive-hover)] transition-transform duration-200 hover:scale-110 z-10"
          aria-label="Close"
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

type AppTab = 'render' | 'perspective_sync' | 'edit' | 'utilities' | 'improve_render' | 'upscale';

interface VirtualTourTabProps {
  state: VirtualTourState;
  setState: React.Dispatch<React.SetStateAction<VirtualTourState>>;
  setActiveTab?: (tab: AppTab) => void;
  setImageForEditing: (image: SourceImage | null) => void;
  onCreateVideoRequest: (imageUrl: string) => void;
  modelConfig: ModelConfig;
  onBack?: () => void;
}

export const VirtualTourTab: React.FC<VirtualTourTabProps> = ({ state, setState, setActiveTab, setImageForEditing, onCreateVideoRequest, modelConfig, onBack }) => {
    const { currentImage, undoStack, redoStack, isLoading, loadingMessage, magnitude } = state;
    const [isModalOpen, setIsModalOpen] = useState(false);

    const handleImageUpload = (image: SourceImage) => {
        setState(prev => ({ ...prev, currentImage: image, undoStack: [], redoStack: [] }));
    };

    const handleRemoveImage = () => {
        setState(prev => ({ ...prev, currentImage: null, undoStack: [], redoStack: [] }));
    };

    const handleNavigate = useCallback(async (moveType: TourMoveType) => {
        if (!currentImage) {
            alert("Vui lòng tải lên ảnh để bắt đầu chuyến tham quan.");
            return;
        }

        const messages: Record<TourMoveType, string> = {
            'pan-up': 'Đang nghiêng camera lên...',
            'pan-down': 'Đang nghiêng camera xuống...',
            'pan-left': 'Đang xoay camera sang trái...',
            'pan-right': 'Đang xoay camera sang phải...',
            'orbit-left': 'Đang di chuyển quanh đối tượng...',
            'orbit-right': 'Đang di chuyển quanh đối tượng...',
            'zoom-in': 'Đang phóng to...',
            'zoom-out': 'Đang thu nhỏ...'
        };
        setState(prev => ({ ...prev, isLoading: true, loadingMessage: messages[moveType] }));

        try {
            const newImageSrc = await generateVirtualTourImage(currentImage, moveType, magnitude, modelConfig);
            if (newImageSrc) {
                const newImage: SourceImage = {
                    base64: newImageSrc.split(',')[1],
                    mimeType: newImageSrc.match(/data:(image\/[a-z]+);/)?.[1] || 'image/png'
                };
                setState(prev => ({
                    ...prev,
                    undoStack: [...prev.undoStack, prev.currentImage!],
                    currentImage: newImage,
                    redoStack: [],
                }));
            } else {
                throw new Error("AI không thể tạo ảnh cho hướng di chuyển này.");
            }
        } catch (error) {
            console.error("Virtual tour navigation failed:", error);
            alert(`Đã xảy ra lỗi: ${error instanceof Error ? error.message : "Unknown error"}`);
        } finally {
            setState(prev => ({ ...prev, isLoading: false }));
        }
    }, [currentImage, magnitude, setState, modelConfig]);
    
    const handleUndo = () => {
        if (undoStack.length > 0) {
            const newUndoStack = [...undoStack];
            const previousImage = newUndoStack.pop();
            setState(prev => ({
                ...prev,
                redoStack: [prev.currentImage!, ...prev.redoStack],
                currentImage: previousImage!,
                undoStack: newUndoStack,
            }));
        }
    };

    const handleRedo = () => {
        if (redoStack.length > 0) {
            const newRedoStack = [...redoStack];
            const nextImage = newRedoStack.shift();
            setState(prev => ({
                ...prev,
                undoStack: [...prev.undoStack, prev.currentImage!],
                currentImage: nextImage!,
                redoStack: newRedoStack,
            }));
        }
    };
    
    const handleEdit = () => {
        if (currentImage) {
            setImageForEditing(currentImage);
            if (setActiveTab) setActiveTab('edit');
        }
    };

    const handleCreateVideo = () => {
        if (currentImage) {
            const imageUrl = `data:${currentImage.mimeType};base64,${currentImage.base64}`;
            onCreateVideoRequest(imageUrl);
        }
    };

    return (
      <>
        {onBack && (
             <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold">
                    <Icon name="arrow-uturn-left" className="w-5 h-5" />
                    Quay Lại Danh Sách
                </button>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">Tham Quan Ảo</h2>
            </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column */}
            <div className="lg:col-span-1 flex flex-col gap-8">
                <Section title="1. Điểm Bắt Đầu">
                    <ImageUpload
                        sourceImage={currentImage}
                        onImageUpload={handleImageUpload}
                        onRemove={handleRemoveImage}
                    />
                </Section>
                {currentImage && (
                    <Section title="2. Bảng Điều Khiển Camera">
                        <div className="space-y-6">
                             <div>
                                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Mức độ di chuyển</label>
                                <div className="flex items-center gap-2 bg-[var(--bg-surface-3)] rounded-md p-1">
                                    {(['15', '30', '45'] as const).map(angle => (
                                        <button 
                                            key={angle}
                                            onClick={() => setState(prev => ({...prev, magnitude: Number(angle) as 15 | 30 | 45}))}
                                            className={`w-full text-sm font-semibold py-1.5 rounded-md transition-colors ${magnitude === Number(angle) ? 'bg-[var(--bg-interactive)] text-[var(--text-interactive)] shadow' : 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]'}`}
                                        >
                                            {angle}°
                                        </button>
                                    ))}
                                </div>
                                <p className="text-xs text-[var(--text-tertiary)] mt-1">Áp dụng cho Pan và Orbit. Zoom có mức độ cố định.</p>
                            </div>

                             {/* Pan Controls */}
                            <div className="space-y-2">
                                <h3 className="font-semibold text-center text-[var(--text-secondary)]">Pan (Xoay camera tại chỗ)</h3>
                                <div className="grid grid-cols-3 gap-2 p-2 bg-[var(--bg-surface-3)]/50 rounded-xl aspect-square max-w-[200px] mx-auto">
                                    <div></div>
                                    <ControlButton icon="chevron-up" label="Lên" onClick={() => handleNavigate('pan-up')} disabled={isLoading} title="Nghiêng camera lên" />
                                    <div></div>
                                    <ControlButton icon="chevron-left" label="Trái" onClick={() => handleNavigate('pan-left')} disabled={isLoading} title="Xoay trái" />
                                    <div className="flex items-center justify-center">
                                        <div className="w-4 h-4 bg-[var(--text-secondary)] rounded-full"></div>
                                    </div>
                                    <ControlButton icon="chevron-right" label="Phải" onClick={() => handleNavigate('pan-right')} disabled={isLoading} title="Xoay phải" />
                                    <div></div>
                                    <ControlButton icon="chevron-down" label="Xuống" onClick={() => handleNavigate('pan-down')} disabled={isLoading} title="Nghiêng camera xuống" />
                                    <div></div>
                                </div>
                            </div>

                             <div className="grid grid-cols-2 gap-4">
                                {/* Zoom Controls */}
                                <div className="space-y-2">
                                    <h3 className="font-semibold text-center text-[var(--text-secondary)]">Zoom</h3>
                                    <div className="flex flex-col gap-2">
                                        <button 
                                            onClick={() => handleNavigate('zoom-in')} 
                                            disabled={isLoading} 
                                            className="flex items-center justify-center gap-2 p-3 bg-[var(--bg-surface-2)] rounded-lg hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] transition-colors disabled:opacity-50"
                                        >
                                            <Icon name="magnifying-glass-plus" className="w-5 h-5" /> Vào
                                        </button>
                                        <button 
                                            onClick={() => handleNavigate('zoom-out')} 
                                            disabled={isLoading}
                                             className="flex items-center justify-center gap-2 p-3 bg-[var(--bg-surface-2)] rounded-lg hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] transition-colors disabled:opacity-50"
                                        >
                                            <Icon name="magnifying-glass-minus" className="w-5 h-5" /> Ra
                                        </button>
                                    </div>
                                </div>

                                {/* Orbit Controls */}
                                <div className="space-y-2">
                                    <h3 className="font-semibold text-center text-[var(--text-secondary)]">Orbit</h3>
                                    <div className="flex flex-col gap-2">
                                        <button 
                                            onClick={() => handleNavigate('orbit-left')} 
                                            disabled={isLoading}
                                            className="flex items-center justify-center gap-2 p-3 bg-[var(--bg-surface-2)] rounded-lg hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] transition-colors disabled:opacity-50"
                                        >
                                            <Icon name="arrow-uturn-left" className="w-5 h-5" /> Trái
                                        </button>
                                        <button 
                                            onClick={() => handleNavigate('orbit-right')} 
                                            disabled={isLoading}
                                            className="flex items-center justify-center gap-2 p-3 bg-[var(--bg-surface-2)] rounded-lg hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] transition-colors disabled:opacity-50"
                                        >
                                             <Icon name="arrow-uturn-right" className="w-5 h-5" /> Phải
                                        </button>
                                    </div>
                                </div>
                             </div>
                             
                             {/* History Controls */}
                             <div className="grid grid-cols-2 gap-4 border-t border-[var(--border-2)] pt-4">
                                 <button 
                                    onClick={handleUndo} 
                                    disabled={undoStack.length === 0 || isLoading}
                                    className="flex items-center justify-center gap-2 p-3 bg-[var(--bg-surface-3)] rounded-lg hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)] transition-colors disabled:opacity-50"
                                 >
                                     <Icon name="arrow-left-circle" className="w-5 h-5" /> Lùi 1 bước
                                 </button>
                                 <button 
                                    onClick={handleRedo} 
                                    disabled={redoStack.length === 0 || isLoading}
                                    className="flex items-center justify-center gap-2 p-3 bg-[var(--bg-surface-3)] rounded-lg hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)] transition-colors disabled:opacity-50"
                                 >
                                     Tiến 1 bước <Icon name="arrow-right-circle" className="w-5 h-5" />
                                 </button>
                             </div>
                        </div>
                    </Section>
                )}
            </div>

            {/* Right Column - Result */}
            <div className="lg:col-span-2">
                <Section title="3. Khung Nhìn">
                    <div className="bg-[var(--bg-surface-4)] rounded-xl overflow-hidden relative min-h-[500px] flex items-center justify-center shadow-inner group">
                        {isLoading ? (
                            <div className="text-center p-8">
                                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--text-accent)] mx-auto mb-4"></div>
                                <p className="text-lg font-semibold text-[var(--text-primary)]">{loadingMessage}</p>
                                <p className="text-sm text-[var(--text-secondary)] mt-2">AI đang tính toán góc nhìn mới...</p>
                            </div>
                        ) : currentImage ? (
                            <>
                                <img 
                                    src={`data:${currentImage.mimeType};base64,${currentImage.base64}`} 
                                    alt="Virtual Tour View" 
                                    className="w-full h-full object-contain max-h-[80vh]"
                                />
                                {/* Overlay Controls */}
                                <div className="absolute top-4 right-4 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                    <button onClick={() => setIsModalOpen(true)} className="p-2 bg-black/60 text-white rounded-md hover:bg-black/80" title="Phóng to">
                                        <Icon name="arrows-expand" className="w-6 h-6" />
                                    </button>
                                    <button onClick={handleEdit} className="p-2 bg-black/60 text-white rounded-md hover:bg-black/80" title="Chỉnh sửa ảnh này">
                                        <Icon name="pencil" className="w-6 h-6" />
                                    </button>
                                    <button onClick={handleCreateVideo} className="p-2 bg-black/60 text-white rounded-md hover:bg-black/80" title="Tạo video từ ảnh này">
                                        <Icon name="film" className="w-6 h-6" />
                                    </button>
                                    <a href={`data:${currentImage.mimeType};base64,${currentImage.base64}`} download={`nbox-tour-${Date.now()}.png`} className="p-2 bg-black/60 text-white rounded-md hover:bg-black/80" title="Tải ảnh về">
                                        <Icon name="download" className="w-6 h-6" />
                                    </a>
                                </div>
                                <div className="absolute bottom-4 left-4 bg-black/60 text-white px-3 py-1 rounded-md text-sm pointer-events-none">
                                    Bước: {undoStack.length + 1}
                                </div>
                            </>
                        ) : (
                            <div className="text-center text-[var(--text-tertiary)]">
                                <Icon name="cursor-arrow-rays" className="w-20 h-20 mx-auto mb-4 opacity-50" />
                                <p className="text-lg">Tải lên ảnh để bắt đầu tham quan</p>
                            </div>
                        )}
                    </div>
                </Section>
            </div>
        </div>
        
        {isModalOpen && currentImage && (
            <FullscreenModal 
                imageUrl={`data:${currentImage.mimeType};base64,${currentImage.base64}`} 
                onClose={() => setIsModalOpen(false)} 
            />
        )}
      </>
    );
};
