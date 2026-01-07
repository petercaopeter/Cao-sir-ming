import React, { useState, useEffect, useRef } from 'react';
import { GenerationResult, Language, ShotConfig, FileWithPreview } from '../types';
import { SHOT_TYPES } from '../constants';
import { generateImage, rewriteShot } from '../services/geminiService';
import { Copy, Check, Pencil, Settings2, FileText, Image as ImageIcon, Loader2, Maximize2, X, RefreshCw, Download, ZoomIn, Sparkles } from 'lucide-react';

interface OutputDisplayProps {
  result: GenerationResult | null;
  isLoading: boolean;
  shotConfigs: ShotConfig[];
  onUpdateShotType: (id: number, newType: string) => void;
  referenceImages: FileWithPreview[];
  aspectRatio: string;
}

const OutputDisplay: React.FC<OutputDisplayProps> = ({ result, isLoading, shotConfigs, onUpdateShotType, referenceImages, aspectRatio }) => {
  const [lang, setLang] = useState<Language>(Language.CN);
  const [copied, setCopied] = useState(false);
  
  // Local state for editing
  const [editedScene, setEditedScene] = useState("");
  const [editedShots, setEditedShots] = useState<string[]>([]);
  
  // Ref to track previous shot types to detect changes for AI rewriting
  const prevShotTypesRef = useRef<string[]>([]);

  // Image Generation States
  const [gridImage, setGridImage] = useState<string | null>(null);
  const [isGeneratingGrid, setIsGeneratingGrid] = useState(false);
  
  const [shotImages, setShotImages] = useState<Record<number, string>>({});
  const [generatingShots, setGeneratingShots] = useState<Record<number, boolean>>({});
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  
  // Rewrite States
  const [rewritingShots, setRewritingShots] = useState<Record<number, boolean>>({});

  // Lightbox State
  const [lightboxImage, setLightboxImage] = useState<{ src: string, title: string } | null>(null);

  // Initialize/Sync local state from RESULT
  useEffect(() => {
    if (result) {
      setEditedScene(lang === Language.CN ? result.sceneDescriptionCn : result.sceneDescriptionEn);
      setEditedShots(
        result.shots.map(s => lang === Language.CN ? s.descriptionCn : s.descriptionEn)
      );
      // Reset images when new result comes in
      setGridImage(null);
      setShotImages({});
      
      // Initialize refs to current configs to prevent immediate rewrite on load
      prevShotTypesRef.current = shotConfigs.map(c => c.type);
    }
  }, [result, lang]);

  // Effect to handle Auto-Rewriting when shotConfigs change (Sync Logic)
  useEffect(() => {
    if (!result) return;

    shotConfigs.forEach((config, index) => {
      const prevType = prevShotTypesRef.current[index];
      const currentType = config.type;

      if (prevType && currentType && prevType !== currentType) {
         // Trigger Rewrite
         handleRewriteShot(index, currentType);
      }
    });

    // Update ref
    prevShotTypesRef.current = shotConfigs.map(c => c.type);
  }, [shotConfigs]);

  const handleRewriteShot = async (index: number, newType: string) => {
    setRewritingShots(prev => ({ ...prev, [index]: true }));

    try {
      const newDescription = await rewriteShot(editedScene, newType, lang);
      
      setEditedShots(prev => {
        const newShots = [...prev];
        newShots[index] = newDescription;
        return newShots;
      });
      
      // Clear generated image for this shot if it exists
      if (shotImages[index]) {
        setShotImages(prev => {
          const newImages = { ...prev };
          delete newImages[index];
          return newImages;
        });
      }

    } catch (error) {
      console.error("Failed to rewrite shot:", error);
    } finally {
      setRewritingShots(prev => ({ ...prev, [index]: false }));
    }
  };

  const handleSceneChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEditedScene(e.target.value);
  };

  const handleShotChange = (index: number, value: string) => {
    const newShots = [...editedShots];
    newShots[index] = value;
    setEditedShots(newShots);
  };

  const handleShotTypeChange = (index: number, newType: string) => {
    // Just update the parent state. The useEffect above will handle the AI rewrite.
    onUpdateShotType(index + 1, newType);
  };

  if (isLoading) {
    return (
      <div className="w-full p-8 border border-gray-800 rounded-xl bg-gray-900/50 flex flex-col items-center justify-center animate-pulse h-full min-h-[400px]">
        <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-4"></div>
        <p className="text-gray-400 font-mono text-sm">Analyzing image features...</p>
        <p className="text-gray-500 text-xs mt-2">Writing scenes & camera angles</p>
      </div>
    );
  }

  if (!result) return null;

  // Construct the final text
  const constructFinalText = () => {
    const header = lang === Language.CN 
      ? `根据[${editedScene}]，生成一张具有凝聚力的[3x3]网格图像，包含在同一环境中的[9]个不同摄像机镜头，严格保持人物/物体、服装和光线的一致性，[8K]分辨率。`
      : `Based on [${editedScene}], generate a cohesive [3x3] grid image containing [9] different camera shots in the same environment, strictly maintaining consistency in character/object, clothing, and lighting, [8K] resolution.`;

    const shotsOutput = editedShots.map((desc, index) => {
      const id = index + 1;
      const currentType = shotConfigs[index]?.type;
      const typeLabel = currentType ? ` [${currentType.split(' (')[0]}]` : '';
      const label = lang === Language.CN ? `镜头0${id}${typeLabel}:` : `Shot 0${id}${typeLabel}:`;
      return `${label} ${desc}`;
    }).join('\n');

    return `${header}\n${shotsOutput}`;
  };

  const finalPromptText = constructFinalText();

  const handleCopy = () => {
    navigator.clipboard.writeText(finalPromptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGenerateGridImage = async () => {
    setIsGeneratingGrid(true);
    try {
      // Pass reference images AND aspect ratio to the generation function
      const base64 = await generateImage(finalPromptText, referenceImages, aspectRatio);
      setGridImage(base64);
      setLightboxImage({ src: base64, title: "Generated 3x3 Grid" });
    } catch (error) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      alert(`Failed to generate grid image. ${errorMessage}`);
    } finally {
      setIsGeneratingGrid(false);
    }
  };

  const handleGenerateShotImage = async (index: number) => {
    setGeneratingShots(prev => ({ ...prev, [index]: true }));
    try {
      const shotDesc = editedShots[index];
      const config = shotConfigs[index];
      // Use null check and extraction to ensure strings
      const shotType = config?.type ? `[${config.type.split(' (')[0]}] ` : '';
      const fullPrompt = `${editedScene}. ${shotType} ${shotDesc}. High quality, 8k resolution, cinematic lighting.`;
      
      // Pass reference images AND aspect ratio to the generation function
      const base64 = await generateImage(fullPrompt, referenceImages, aspectRatio);
      setShotImages(prev => ({ ...prev, [index]: base64 }));
    } catch (error) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      alert(`Failed to generate shot image. ${errorMessage}`);
    } finally {
      setGeneratingShots(prev => ({ ...prev, [index]: false }));
    }
  };

  const handleBatchGenerateShots = async () => {
    if (isBatchGenerating) return;
    setIsBatchGenerating(true);

    try {
      for (let i = 0; i < editedShots.length; i++) {
        // Skip if there's no description
        if (!editedShots[i]) continue;
        
        // Sequentially generate to avoid overwhelming browser/API or confusing the user
        await handleGenerateShotImage(i);
      }
    } catch (error) {
      console.error("Batch generation interrupted:", error);
    } finally {
      setIsBatchGenerating(false);
    }
  };

  // Helper to download a single image
  const triggerDownload = (dataBase64: string, filename: string) => {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${dataBase64}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBatchDownload = () => {
    let downloadCount = 0;
    const DELAY_MS = 500; // Delay between downloads to prevent browser throttling

    // 1. Download Grid Image if exists
    if (gridImage) {
      triggerDownload(gridImage, 'storyboard-grid.png');
      downloadCount++;
    }

    // 2. Download Individual Shots if exists
    const sortedIndices = Object.keys(shotImages).map(Number).sort((a, b) => a - b);

    if (sortedIndices.length > 0) {
      sortedIndices.forEach((index) => {
        const data = shotImages[index];
        // Stagger the downloads
        setTimeout(() => {
          triggerDownload(data, `shot-0${index + 1}-preview.png`);
        }, downloadCount * DELAY_MS);
        downloadCount++;
      });
    }

    if (downloadCount === 0) {
      alert("No images generated yet to download.");
    }
  };

  const handleDownloadAllShotsOnly = () => {
    const DELAY_MS = 500;
    const sortedIndices = Object.keys(shotImages).map(Number).sort((a, b) => a - b);

    if (sortedIndices.length === 0) {
      alert("No individual shot images generated yet.");
      return;
    }

    sortedIndices.forEach((index, i) => {
      const data = shotImages[index];
      setTimeout(() => {
        triggerDownload(data, `shot-0${index + 1}-preview.png`);
      }, i * DELAY_MS);
    });
  };

  return (
    <>
      <div className="w-full h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sticky top-0 z-20 bg-gray-900/95 backdrop-blur py-3 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setLang(Language.CN)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold tracking-wide transition-colors ${lang === Language.CN ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
            >
              CN
            </button>
            <button 
              onClick={() => setLang(Language.EN)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold tracking-wide transition-colors ${lang === Language.EN ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
            >
              EN
            </button>
          </div>
          <div className="flex items-center gap-2">
             <button 
              onClick={handleBatchDownload}
              className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 rounded-lg transition-all border border-gray-700 active:scale-95 mr-2"
              title="Download all currently generated images (Grid + Shots)"
            >
              <Download size={14} />
              <span className="hidden sm:inline">BATCH SAVE (ALL)</span>
            </button>

            <button 
              onClick={handleGenerateGridImage}
              disabled={isGeneratingGrid}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold text-white rounded-lg transition-all border border-purple-500/50 ${
                isGeneratingGrid 
                  ? 'bg-purple-900/50 cursor-wait' 
                  : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-900/30 active:scale-95'
              }`}
            >
              {isGeneratingGrid ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
              {isGeneratingGrid ? 'GENERATING...' : 'GENERATE GRID'}
            </button>
            
            <button 
              onClick={handleCopy}
              className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gray-800 hover:bg-gray-700 rounded-lg transition-all border border-gray-700 active:scale-95"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'COPIED' : 'COPY TEXT'}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 space-y-6 pb-8">
          
          {/* Final Prompt Preview (Read-Only) */}
          <div className="space-y-2 bg-indigo-900/10 p-4 rounded-xl border border-indigo-500/30 shadow-inner relative group">
            <div className="flex justify-between items-center mb-1">
              <label className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider">
                <FileText size={12} />
                Total Prompt (Real-time Preview)
              </label>
              {gridImage && (
                <button 
                  onClick={() => setLightboxImage({ src: gridImage, title: "Generated 3x3 Grid" })}
                  className="text-[10px] text-indigo-300 hover:text-white flex items-center gap-1 bg-indigo-500/20 px-2 py-1 rounded"
                >
                  <Maximize2 size={10} /> View Image
                </button>
              )}
            </div>
            <textarea
              value={finalPromptText}
              readOnly
              className="w-full bg-transparent border-none p-0 text-sm text-indigo-100/90 focus:ring-0 outline-none resize-none font-mono scrollbar-thin scrollbar-thumb-indigo-500/30 h-[100px] leading-relaxed"
            />
          </div>

          {/* Scene Description Input */}
          <div className="space-y-2 bg-gray-900/40 p-4 rounded-xl border border-gray-800">
            <label className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
              <Pencil size={12} />
              Edit Scene Description
            </label>
            <textarea
              value={editedScene}
              onChange={handleSceneChange}
              className="w-full bg-gray-950/50 border border-gray-700 rounded-lg p-3 text-sm text-gray-300 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all min-h-[80px] leading-relaxed resize-y font-mono"
              placeholder="Edit the scene description here to update the final prompt..."
            />
          </div>

          {/* Grid Shots Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-800 pb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider">
                <Settings2 size={12} />
                Edit Individual Shots (3x3 Grid)
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={handleBatchGenerateShots}
                  disabled={isBatchGenerating}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold text-white rounded border transition-all active:scale-95 ${
                    isBatchGenerating 
                      ? 'bg-indigo-900/50 border-indigo-500/30 cursor-wait' 
                      : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 hover:border-indigo-400 shadow-lg shadow-indigo-900/20'
                  }`}
                  title="Sequentially generate images for all 9 shots"
                >
                  {isBatchGenerating ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  {isBatchGenerating ? 'GENERATING...' : 'GENERATE ALL SHOTS'}
                </button>
                
                <button 
                  onClick={handleDownloadAllShotsOnly}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold text-indigo-300 hover:text-white bg-indigo-900/30 hover:bg-indigo-900/60 rounded border border-indigo-500/30 hover:border-indigo-500/60 transition-all active:scale-95"
                  title="Download only the generated individual shot images"
                >
                  <Download size={12} />
                  DOWNLOAD ALL SHOTS
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {editedShots.map((shot, index) => (
                <div 
                  key={index} 
                  className={`flex flex-col bg-gray-800/30 border rounded-xl overflow-hidden transition-all group shadow-sm ${rewritingShots[index] ? 'border-indigo-500/50 ring-1 ring-indigo-500/20' : 'border-gray-700/60 hover:border-indigo-500/30'}`}
                >
                  {/* Shot Header */}
                  <div className="flex items-center justify-between px-3 py-2 bg-gray-800/80 border-b border-gray-700/60">
                    <span className="text-[10px] font-mono font-bold text-indigo-300 bg-indigo-500/10 px-1.5 py-0.5 rounded">
                      {lang === Language.CN ? `镜头 0${index + 1}` : `SHOT 0${index + 1}`}
                    </span>
                    
                    <div className="flex items-center gap-2">
                      {/* Shot Type Dropdown */}
                      <div className="relative">
                        <select
                          value={shotConfigs[index]?.type || ""}
                          onChange={(e) => handleShotTypeChange(index, e.target.value)}
                          disabled={rewritingShots[index]}
                          className={`bg-transparent text-[10px] font-medium focus:text-indigo-400 cursor-pointer appearance-none outline-none transition-colors text-right max-w-[80px] truncate ${rewritingShots[index] ? 'text-indigo-400' : 'text-gray-400 hover:text-gray-200'}`}
                          title="Change shot type (Syncs with Left Panel & Rewrites)"
                        >
                          {SHOT_TYPES.map((t) => (
                            <option key={t} value={t} className="bg-gray-900 text-gray-300">
                              {t.split(' (')[0]}
                            </option>
                          ))}
                        </select>
                        {rewritingShots[index] && (
                          <div className="absolute right-0 top-0 bottom-0 flex items-center pr-2 pointer-events-none">
                            <RefreshCw size={10} className="animate-spin text-indigo-400" />
                          </div>
                        )}
                      </div>

                      {/* Generate Shot Image Button */}
                      <button
                        onClick={() => handleGenerateShotImage(index)}
                        disabled={generatingShots[index] || rewritingShots[index]}
                        className={`p-1 rounded hover:bg-gray-700 transition-colors ${generatingShots[index] ? 'text-indigo-400' : 'text-gray-400 hover:text-indigo-400'}`}
                        title="Generate preview image for this shot"
                      >
                        {generatingShots[index] ? <Loader2 size={12} className="animate-spin" /> : <ImageIcon size={12} />}
                      </button>
                    </div>
                  </div>

                  {/* Generated Image Preview for Single Shot with Hover Actions */}
                  {shotImages[index] && (
                    <div className="w-full aspect-video bg-black relative group/img border-b border-gray-700/50">
                      <img 
                        src={`data:image/png;base64,${shotImages[index]}`} 
                        alt={`Shot ${index + 1} preview`} 
                        className="w-full h-full object-cover"
                      />
                      
                      {/* Overlay Actions: Zoom and Individual Download */}
                      <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/40 transition-all flex items-center justify-center gap-3 opacity-0 group-hover/img:opacity-100 backdrop-blur-[1px]">
                        <button
                          onClick={() => setLightboxImage({ src: shotImages[index], title: `Shot 0${index + 1} Preview` })}
                          className="p-2 bg-gray-900/80 rounded-full hover:bg-indigo-600 text-white transition-all transform hover:scale-110 shadow-xl border border-white/10"
                          title="Zoom In"
                        >
                          <ZoomIn size={18} />
                        </button>
                        <a
                          href={`data:image/png;base64,${shotImages[index]}`}
                          download={`shot-0${index + 1}-preview.png`}
                          className="p-2 bg-gray-900/80 rounded-full hover:bg-emerald-600 text-white transition-all transform hover:scale-110 shadow-xl border border-white/10"
                          title="Download Image"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Download size={18} />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Shot Content */}
                  <div className="relative flex-1 flex flex-col">
                    <textarea
                      value={shot}
                      onChange={(e) => handleShotChange(index, e.target.value)}
                      disabled={rewritingShots[index]}
                      className={`w-full flex-1 bg-transparent p-3 text-xs text-gray-300 focus:bg-gray-900/50 focus:ring-0 outline-none transition-all resize-none font-mono leading-relaxed disabled:opacity-50 disabled:cursor-wait ${shotImages[index] ? 'min-h-[80px]' : 'min-h-[140px]'}`}
                    />
                    {rewritingShots[index] && (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-900/20 backdrop-blur-[1px]">
                         <div className="flex flex-col items-center gap-2">
                           <Loader2 size={16} className="animate-spin text-indigo-400" />
                           <span className="text-[10px] text-indigo-300 font-medium tracking-wide">AI REWRITING...</span>
                         </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Generic Lightbox Modal */}
        {lightboxImage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="relative max-w-7xl w-full h-full max-h-[90vh] flex flex-col items-center justify-center" onClick={(e) => e.stopPropagation()}>
              
              <div className="absolute top-0 right-0 p-4 z-10 flex gap-2">
                 <button 
                  onClick={() => setLightboxImage(null)}
                  className="p-2 bg-black/50 text-white rounded-full hover:bg-gray-800 transition-colors border border-white/10"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="relative w-full h-full flex items-center justify-center">
                <img 
                  src={`data:image/png;base64,${lightboxImage.src}`} 
                  alt={lightboxImage.title} 
                  className="max-w-full max-h-full object-contain shadow-2xl rounded"
                />
              </div>

              <div className="mt-4 flex gap-4 bg-black/60 px-6 py-3 rounded-full backdrop-blur-md border border-white/10">
                <span className="text-white font-medium">{lightboxImage.title}</span>
                <div className="w-px h-6 bg-gray-500 mx-2"></div>
                <a 
                  href={`data:image/png;base64,${lightboxImage.src}`} 
                  download="storygrid-image.png"
                  className="text-indigo-400 hover:text-white font-bold transition-colors flex items-center gap-2"
                >
                  <Download size={16} /> Download
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default OutputDisplay;