import React from 'react';
import { BaseQuestionEditorProps } from '../types';
import { ArrowUp, ArrowDown, Minus, Image as ImageIcon, X, Plus, GripVertical } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

export const OrderingEditor: React.FC<BaseQuestionEditorProps> = ({
  qOptions,
  setQOptions,
  setQCorrect
}) => {
  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const sourceIndex = result.source.index;
    const destinationIndex = result.destination.index;
    
    if (sourceIndex === destinationIndex) return;

    setQOptions((prev: any[]) => {
      const newOptions = Array.from(prev);
      const [reorderedItem] = newOptions.splice(sourceIndex, 1);
      newOptions.splice(destinationIndex, 0, reorderedItem);
      return newOptions;
    });
  };

  const optionsLength = qOptions.length;
  React.useEffect(() => {
    setQCorrect(Array.from({ length: optionsLength }, (_, i) => i));
  }, [optionsLength, setQCorrect]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700">Set the Correct Order</label>
        <div className="text-xs text-slate-500">Provide the items in their correct sequence (drag to reorder)</div>
      </div>
      
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="ordering-options">
          {(provided) => (
            <div 
              className="space-y-3"
              {...provided.droppableProps}
              ref={provided.innerRef}
            >
              {qOptions.map((opt, idx) => (
                <Draggable key={opt.id || `opt-${idx}`} draggableId={opt.id || `opt-${idx}`} index={idx}>
                  {(provided, snapshot) => (
                    <div 
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      style={{ ...provided.draggableProps.style }}
                      className={`flex gap-2 p-3 rounded-xl border items-center ${
                        snapshot.isDragging 
                          ? 'border-blue-500 bg-blue-50 shadow-lg z-50' 
                          : 'border-slate-100 bg-white shadow-sm hover:border-blue-200'
                      }`}
                    >
                      <div 
                        {...provided.dragHandleProps}
                        className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors"
                      >
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div className="font-bold text-slate-400 w-6 text-center">{idx + 1}</div>
                      
                      <div className="flex-1 space-y-2">
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            setQOptions((prev: any[]) => {
                              const next = [...prev];
                              next[idx] = { ...opt, text: e.target.value };
                              return next;
                            });
                          }}
                          className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-blue-500 transition-all text-sm"
                          placeholder={`Item ${idx + 1}`}
                        />
                        <div className="relative">
                          <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                          <input
                            type="url"
                            value={opt.imageUrl}
                            onChange={(e) => {
                              setQOptions((prev: any[]) => {
                                const next = [...prev];
                                next[idx] = { ...opt, imageUrl: e.target.value };
                                return next;
                              });
                            }}
                            className="w-full pl-8 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500"
                            placeholder="Item image URL (optional)"
                          />
                          {opt.imageUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                 setQOptions((prev: any[]) => {
                                    const next = [...prev];
                                    next[idx] = { ...opt, imageUrl: '' };
                                    return next;
                                  });
                              }}
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-md transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {opt.imageUrl && (
                          <div className="relative mt-2 p-1 border border-slate-100 rounded-lg bg-slate-50/50 w-fit">
                            <img src={opt.imageUrl} alt="Opt Preview" className="h-16 object-contain rounded border border-white shadow-sm" referrerPolicy="no-referrer" />
                          </div>
                        )}
                      </div>

                      {qOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setQOptions((prev: any[]) => prev.filter((_, i) => i !== idx));
                          }}
                          className="px-3 text-slate-400 hover:text-red-500 transition-colors"
                          title="Remove item"
                        >
                          <Minus className="w-5 h-5"/>
                        </button>
                      )}
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
              {qOptions.length < 10 && (
                <button
                  type="button"
                  onClick={() => setQOptions((prev: any[]) => [...prev, { id: Date.now().toString(), text: '', imageUrl: '' }])}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1.5 ml-1 mt-2 p-2 rounded-lg hover:bg-blue-50 transition-colors"
                >
                  <Plus className="w-4 h-4"/> Add Item
                </button>
              )}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
};
