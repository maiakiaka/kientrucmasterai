
import React, { useState, useRef, useEffect } from 'react';
import { Icon } from './icons';

interface ImageAdjustmentModalProps {
    imageUrl: string;
    onClose: () => void;
}

interface Adjustments {
    brightness: number;
    contrast: number;
    saturation: number;
    warmth: number; // Sepia
    tint: number;   // Hue Rotate
}

const initialAdjustments: Adjustments = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
    tint: 0,
};

const PRESETS = [
    { name: 'Mặc định', values: initialAdjustments },
    { name: 'Rực rỡ', values: { brightness: 105, contrast: 110, saturation: 140, warmth: 0, tint: 0 } },
    { name: 'Trong trẻo', values: { brightness: 110, contrast: 105, saturation: 105, warmth: 0, tint: 0 } },
    { name: 'Cổ điển', values: { brightness: 90, contrast: 90, saturation: 70, warmth: 40, tint: 0 } },
    { name: 'Phim nhựa', values: { brightness: 100, contrast: 115, saturation: 90, warmth: 20, tint: -10 } },
    { name: 'Đen trắng', values: { brightness: 100, contrast: 120, saturation: 0, warmth: 0, tint: 0 } },
    { name: 'Mùa thu', values: { brightness: 105, contrast: 100, saturation: 110, warmth: 30, tint: 0 } },
    { name: 'U ám', values: { brightness: 90, contrast: 95, saturation: 80, warmth: 0, tint: 10 } },
];

export const ImageAdjustmentModal: React.FC<ImageAdjustmentModalProps> = ({ imageUrl, onClose }) => {
    const [adjustments, setAdjustments] = useState<Adjustments>(initialAdjustments);
    const [isComparing, setIsComparing] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const getFilterString = (adj: Adjustments) => {
        return `brightness(${adj.brightness}%) contrast(${adj.contrast}%) saturate(${adj.saturation}%) sepia(${adj.warmth}%) hue-rotate(${adj.tint}deg)`;
    };

    const handleReset = () => setAdjustments(initialAdjustments);

    const handleDownload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = imageUrl;
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.filter = getFilterString(adjustments);
            ctx.drawImage(img, 0, 0, img.width, img.height);
            
            const link = document.createElement('a');
            link.download = `nbox-ai-adjusted-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        };
    };

    return (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-50 p-4 font-inter">
            <div className="bg-[var(--bg-surface-4)] border border-[var(--border-1)] rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] flex flex-col md:flex-row overflow-hidden relative">
                
                {/* Close Button */}
                <button 
                    onClick={onClose} 
                    className="absolute top-4 right-4 z-20 p-2 bg-black/50 text-white rounded-full hover:bg-red-600 transition-colors"
                >
                    <Icon name="x-mark" className="w-6 h-6" />
                </button>

                {/* Left: Image Preview */}
                <div className="flex-grow bg-black/20 flex items-center justify-center p-4 relative overflow-hidden h-[50vh] md:h-auto">
                    <img 
                        src={imageUrl} 
                        alt="Preview" 
                        className="max-w-full max-h-full object-contain transition-all duration-100"
                        style={{ filter: isComparing ? 'none' : getFilterString(adjustments) }}
                    />
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                        <button
                            onMouseDown={() => setIsComparing(true)}
                            onMouseUp={() => setIsComparing(false)}
                            onMouseLeave={() => setIsComparing(false)}
                            onTouchStart={() => setIsComparing(true)}
                            onTouchEnd={() => setIsComparing(false)}
                            className="bg-black/60 text-white px-4 py-2 rounded-full text-sm font-semibold backdrop-blur-sm border border-white/20 select-none active:bg-[var(--bg-interactive)] active:border-[var(--border-interactive)] transition-all"
                        >
                            {isComparing ? 'Đang xem ảnh gốc' : 'Nhấn giữ để so sánh'}
                        </button>
                    </div>
                    {/* Hidden Canvas for Export */}
                    <canvas ref={canvasRef} className="hidden" />
                </div>

                {/* Right: Controls */}
                <div className="w-full md:w-96 bg-[var(--bg-surface-1)] border-l border-[var(--border-1)] flex flex-col h-[40vh] md:h-auto">
                    <div className="p-6 border-b border-[var(--border-2)] bg-[var(--bg-surface-2)]">
                        <h3 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                            <Icon name="adjustments" className="w-6 h-6 text-[var(--text-accent)]" />
                            Chỉnh màu
                        </h3>
                    </div>

                    <div className="flex-grow p-6 space-y-8 overflow-y-auto custom-scrollbar">
                        {/* Presets Grid */}
                        <div className="space-y-3">
                            <label className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Bộ lọc mẫu</label>
                            <div className="grid grid-cols-2 gap-2">
                                {PRESETS.map((preset) => (
                                    <button
                                        key={preset.name}
                                        onClick={() => setAdjustments(preset.values)}
                                        className="px-3 py-2 text-sm font-medium rounded-lg bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)] transition-all text-center border border-transparent hover:border-[var(--border-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
                                    >
                                        {preset.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <hr className="border-[var(--border-2)]" />

                        {/* Adjustments Sliders */}
                        <div className="space-y-6">
                            {/* Brightness */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm font-medium text-[var(--text-secondary)]">
                                    <span>Độ sáng (Brightness)</span>
                                    <span>{adjustments.brightness}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="200" value={adjustments.brightness}
                                    onChange={(e) => setAdjustments({...adjustments, brightness: Number(e.target.value)})}
                                    className="w-full h-2 bg-[var(--bg-surface-3)] rounded-lg appearance-none cursor-pointer accent-[var(--bg-interactive)]"
                                />
                            </div>

                            {/* Contrast */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm font-medium text-[var(--text-secondary)]">
                                    <span>Tương phản (Contrast)</span>
                                    <span>{adjustments.contrast}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="200" value={adjustments.contrast}
                                    onChange={(e) => setAdjustments({...adjustments, contrast: Number(e.target.value)})}
                                    className="w-full h-2 bg-[var(--bg-surface-3)] rounded-lg appearance-none cursor-pointer accent-[var(--bg-interactive)]"
                                />
                            </div>

                            {/* Saturation */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm font-medium text-[var(--text-secondary)]">
                                    <span>Độ bão hòa (Saturation)</span>
                                    <span>{adjustments.saturation}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="200" value={adjustments.saturation}
                                    onChange={(e) => setAdjustments({...adjustments, saturation: Number(e.target.value)})}
                                    className="w-full h-2 bg-[var(--bg-surface-3)] rounded-lg appearance-none cursor-pointer accent-[var(--bg-interactive)]"
                                />
                            </div>

                            {/* Warmth (Sepia) */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm font-medium text-[var(--text-secondary)]">
                                    <span>Độ ấm (Warmth)</span>
                                    <span>{adjustments.warmth}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="100" value={adjustments.warmth}
                                    onChange={(e) => setAdjustments({...adjustments, warmth: Number(e.target.value)})}
                                    className="w-full h-2 bg-[var(--bg-surface-3)] rounded-lg appearance-none cursor-pointer accent-orange-400"
                                />
                            </div>

                            {/* Tint (Hue Rotate) */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm font-medium text-[var(--text-secondary)]">
                                    <span>Sắc độ (Tint)</span>
                                    <span>{adjustments.tint}°</span>
                                </div>
                                <input 
                                    type="range" min="-180" max="180" value={adjustments.tint}
                                    onChange={(e) => setAdjustments({...adjustments, tint: Number(e.target.value)})}
                                    className="w-full h-2 bg-[var(--bg-surface-3)] rounded-lg appearance-none cursor-pointer accent-pink-500"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-6 border-t border-[var(--border-2)] bg-[var(--bg-surface-2)] flex flex-col gap-3">
                        <button 
                            onClick={handleReset}
                            className="w-full py-3 rounded-lg font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] transition-colors"
                        >
                            Đặt Lại Mặc Định
                        </button>
                        <button 
                            onClick={handleDownload}
                            className="w-full py-3 rounded-lg font-bold text-white bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"
                        >
                            <Icon name="download" className="w-5 h-5" />
                            Tải Ảnh Đã Chỉnh
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
