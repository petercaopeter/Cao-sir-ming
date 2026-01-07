import React from 'react';
import { ShotConfig } from '../types';
import { SHOT_TYPES, ASPECT_RATIOS } from '../constants';
import { Camera, ChevronDown, Monitor } from 'lucide-react';

interface GridConfiguratorProps {
  configs: ShotConfig[];
  setConfigs: React.Dispatch<React.SetStateAction<ShotConfig[]>>;
  aspectRatio: string;
  setAspectRatio: (ratio: string) => void;
}

const GridConfigurator: React.FC<GridConfiguratorProps> = ({ configs, setConfigs, aspectRatio, setAspectRatio }) => {
  const updateShotType = (id: number, newType: string) => {
    setConfigs((prev) => 
      prev.map((shot) => shot.id === id ? { ...shot, type: newType } : shot)
    );
  };

  // Helper to get visual shape class based on ratio
  const getShapeClass = (ratio: string) => {
    switch (ratio) {
      case "21:9": return "w-7 h-3";
      case "16:9": return "w-6 h-3.5";
      case "3:2": return "w-5 h-3.5";
      case "4:3": return "w-5 h-4";
      case "1:1": return "w-4 h-4";
      case "3:4": return "w-4 h-5";
      case "2:3": return "w-3.5 h-5";
      case "9:16": return "w-3.5 h-6";
      default: return "w-5 h-3";
    }
  };

  return (
    <div className="w-full max-w-md mx-auto mb-8">
      {/* Aspect Ratio Selector */}
      <div className="mb-6">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <Monitor size={14} />
          Aspect Ratio
        </h3>
        <div className="grid grid-cols-4 gap-2">
          {ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio}
              onClick={() => setAspectRatio(ratio)}
              className={`flex flex-col items-center justify-center p-2 rounded-lg transition-all border ${
                aspectRatio === ratio
                  ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg shadow-indigo-500/10'
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750 hover:border-gray-600'
              }`}
            >
              <div className={`border-2 rounded-sm mb-1 ${
                aspectRatio === ratio ? 'border-indigo-400' : 'border-gray-500'
              } ${getShapeClass(ratio)}`}></div>
              <span className="text-[10px] font-medium">{ratio}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid Configuration */}
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
        <Camera size={14} />
        Configure 3x3 Grid
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {configs.map((shot) => (
          <div key={shot.id} className="relative group aspect-square">
            <select
              value={shot.type}
              onChange={(e) => updateShotType(shot.id, e.target.value)}
              className="appearance-none w-full h-full p-2 bg-gray-800 border border-gray-700 rounded-lg text-xs text-center text-gray-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none cursor-pointer hover:bg-gray-750 transition-colors flex flex-col justify-center items-center"
              style={{ paddingBottom: '1.5rem' }} // Space for label
            >
              <option value="" disabled>Select Shot</option>
              {SHOT_TYPES.map((t) => (
                <option key={t} value={t}>{t.split(' (')[0]}</option>
              ))}
            </select>
            
            {/* Visual overlay for better UI */}
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-1">
              <span className="text-2xl font-bold text-indigo-500/20 mb-1">{shot.id}</span>
              <span className="text-[10px] text-center leading-tight font-medium text-gray-300 px-1">
                {shot.type.split(' (')[0]}
              </span>
            </div>
            
            <div className="absolute bottom-1 right-1 pointer-events-none text-gray-500">
              <ChevronDown size={10} />
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-500 mt-2 text-center">Click any square to change the camera angle.</p>
    </div>
  );
};

export default GridConfigurator;