import React, { useState, useCallback } from 'react';
import { Upload, X, ZoomIn } from 'lucide-react';
import { FileWithPreview } from '../types';

interface ImageUploaderProps {
  images: FileWithPreview[];
  setImages: React.Dispatch<React.SetStateAction<FileWithPreview[]>>;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ images, setImages }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  const processFiles = useCallback((incomingFiles: FileList | File[]) => {
    const currentCount = images.length;
    const remainingSlots = 3 - currentCount;
    
    if (remainingSlots <= 0) return;

    // Convert FileList to Array if necessary
    const fileArray = Array.isArray(incomingFiles) ? incomingFiles : Array.from(incomingFiles);
    
    // Filter for image types just in case
    const validImageFiles = fileArray.filter(file => file.type.startsWith('image/'));

    // Slice to fit remaining slots
    const filesToAdd = validImageFiles.slice(0, remainingSlots);

    const newFiles = filesToAdd.map((file: File) => 
      Object.assign(file, {
        preview: URL.createObjectURL(file)
      })
    );
    
    setImages((prev) => [...prev, ...newFiles]);
  }, [images.length, setImages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      // Reset input value so same file can be selected again if needed
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length < 3) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const newImages = [...prev];
      URL.revokeObjectURL(newImages[index].preview);
      newImages.splice(index, 1);
      return newImages;
    });
  };

  const isMaxed = images.length >= 3;

  return (
    <div className="w-full mb-8">
      <div className="flex flex-col gap-4">
        <label 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg transition-all duration-200 ${
            isMaxed
              ? 'border-gray-800 bg-gray-900 cursor-not-allowed opacity-50' 
              : isDragging
                ? 'border-indigo-400 bg-gray-800 scale-[1.02] shadow-lg shadow-indigo-900/20 cursor-copy'
                : 'border-gray-700 bg-gray-800 hover:bg-gray-750 cursor-pointer'
          }`}
        >
          <div className="flex flex-col items-center justify-center pt-5 pb-6 pointer-events-none">
            <Upload className={`w-8 h-8 mb-2 transition-colors ${
              isMaxed ? 'text-gray-600' : isDragging ? 'text-indigo-300' : 'text-indigo-400'
            }`} />
            <p className="text-sm text-gray-400 text-center px-4">
              <span className={`font-semibold ${
                isMaxed ? 'text-gray-500' : isDragging ? 'text-indigo-300' : 'text-indigo-400'
              }`}>
                {isMaxed 
                  ? 'Max limit reached' 
                  : isDragging 
                    ? 'Drop images here' 
                    : 'Click or Drag to upload'
                }
              </span>
              {!isMaxed && <span className="hidden sm:inline"> (Max 3)</span>}
            </p>
            <p className="text-xs text-gray-500 mt-1">PNG, JPG</p>
          </div>
          <input 
            type="file" 
            className="hidden" 
            onChange={handleFileChange} 
            accept="image/*" 
            multiple 
            disabled={isMaxed}
          />
        </label>

        {images.length > 0 && (
          <div className="flex flex-wrap gap-4 mt-2">
            {images.map((img, index) => (
              <div 
                key={index} 
                className="relative group w-24 h-24 rounded-md overflow-hidden border border-gray-700 shadow-md cursor-zoom-in"
                onClick={() => setFullscreenImage(img.preview)}
              >
                <img 
                  src={img.preview} 
                  alt={`Preview ${index}`} 
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" 
                />
                
                {/* Visual indicator for zooming */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                  <ZoomIn className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" size={20} />
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent opening modal when clicking delete
                    removeImage(index);
                  }}
                  className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 hover:text-white z-10"
                  title="Remove image"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {fullscreenImage && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-8 animate-in fade-in duration-200"
          onClick={() => setFullscreenImage(null)}
        >
          <div className="relative max-w-5xl max-h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
             <img 
               src={fullscreenImage} 
               alt="Full size reference" 
               className="max-w-full max-h-[90vh] object-contain rounded shadow-2xl"
             />
             <button
               onClick={() => setFullscreenImage(null)}
               className="absolute -top-12 right-0 text-white hover:text-gray-300 transition-colors bg-white/10 p-2 rounded-full"
             >
               <X size={24} />
             </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageUploader;