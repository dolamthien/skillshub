import React from 'react';
import { QuestionPlugin } from '../types';
import { QuestionType } from '../../../types';
import { ListOrdered, ArrowUp, ArrowDown, GripVertical } from 'lucide-react';
import { OrderingEditor } from '../components/OrderingEditor';
import { renderQuestionContent, renderOptionContent } from '../components/SharedViewer';
import { Check, X } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

export const OrderingPlugin: QuestionPlugin = {
  type: QuestionType.ORDERING,
  label: 'Ordering',
  icon: ListOrdered,

  getDefaultCorrectAnswer: () => [0, 1], // Just indices

  getCleanDataBeforeSave: ({ qOptions }) => {
    const validOptions = qOptions
      .map(o => ({ ...o, text: (o.text || '').trim(), imageUrl: (o.imageUrl || '').trim() }))
      .filter(o => o.text !== '' || o.imageUrl !== '');

    return {
      options: validOptions,
      correctAnswer: validOptions.map((_, i) => i) // the array of indices in correct order
    };
  },

  renderEditor: (props) => {
    // If not enough options are present by default, we'll ensure at least 2 when mounting, but generic editor props handles it
    return <OrderingEditor {...props} />;
  },

  isAnswerCorrect: (question, userAnswer) => {
    const uArr = (userAnswer as number[]) || [];
    const cArr = (question.correctAnswer as number[]) || [];
    if (uArr.length !== cArr.length) return false;
    return uArr.every((v, i) => v === cArr[i]);
  },

  renderViewer: ({ question, selectedAnswer, onAnswerChange, disabled, showFeedback }) => {
    // For Ordering, selectedAnswer is an array of indices [2, 0, 1] representing the user's order
    // Initialize if empty. We need to display the options in the currently selected order.
    // However, initially, we need a random order so the user has to do some work.
    
    // We'll use React.useMemo to create an initial shuffled order state to avoid reshuffling on every render.
    // If selectedAnswer is empty, we must tell parent to update it with the default initial order.
    
    // Since we can't easily call onAnswerChange during render securely without loops, we will just manage local display order if selectedAnswer is falsy
    const defaultOrder = React.useMemo(() => {
       const initial = question.options?.map((_, i) => i) || [];
       // Simple deterministic shuffle based on question id
       let seed = question.id ? question.id.charCodeAt(0) : 0;
       return initial.sort((a, b) => {
         seed = (seed * 9301 + 49297) % 233280;
         const rnd1 = seed / 233280;
         seed = (seed * 9301 + 49297) % 233280;
         const rnd2 = seed / 233280;
         return rnd1 - rnd2;
       });
    }, [question.id, question.options]);

    const currentOrder = (selectedAnswer as number[])?.length === question.options?.length ? (selectedAnswer as number[]) : defaultOrder;

    // Report back to parent immediately if we just initialized to a valid array but parent has null?
    // React strict mode might complain, but we'll use a `useEffect`.
    React.useEffect(() => {
      if (!selectedAnswer || (selectedAnswer as number[]).length !== currentOrder.length) {
        onAnswerChange(currentOrder);
      }
    }, [currentOrder, selectedAnswer, onAnswerChange]);

    const moveItem = (idxInOrder: number, direction: 'up' | 'down') => {
      if (disabled) return;
      if (direction === 'up' && idxInOrder === 0) return;
      if (direction === 'down' && idxInOrder === currentOrder.length - 1) return;

      const targetIdx = direction === 'up' ? idxInOrder - 1 : idxInOrder + 1;
      const newOrder = [...currentOrder];
      [newOrder[idxInOrder], newOrder[targetIdx]] = [newOrder[targetIdx], newOrder[idxInOrder]];
      onAnswerChange(newOrder);
    };

    const handleDragEnd = (result: DropResult) => {
      if (disabled) return;
      if (!result.destination) return;
      
      const sourceIndex = result.source.index;
      const destinationIndex = result.destination.index;
      
      if (sourceIndex === destinationIndex) return;

      const newOrder = Array.from(currentOrder);
      const [reorderedItem] = newOrder.splice(sourceIndex, 1);
      newOrder.splice(destinationIndex, 0, reorderedItem);
      
      onAnswerChange(newOrder);
    };

    return (
      <div className="space-y-6">
        {renderQuestionContent(question.content)}
        <div className="space-y-2">
          <div className="text-sm text-slate-500 font-medium mb-3">Arrange in the correct order:</div>
          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId={`ordering-${question.id || 'default'}`} isDropDisabled={disabled}>
              {(provided) => (
                <div 
                  className="space-y-3"
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                >
                  {currentOrder.map((optIdx, idx) => {
                    const option = question.options?.[optIdx];
                    if (!option) return null;

                    const isCorrectPosition = showFeedback && question.correctAnswer?.[idx] === optIdx;
                    const isWrongPosition = showFeedback && !isCorrectPosition;

                    return (
                      <Draggable key={option.id || `opt-${optIdx}`} draggableId={option.id || `opt-${optIdx}`} index={idx} isDragDisabled={disabled}>
                        {(provided, snapshot) => (
                          <div 
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            style={{ ...provided.draggableProps.style }}
                            className={`
                              w-full px-4 py-3 rounded-xl border-2 flex items-center gap-4 transition-colors
                              ${isCorrectPosition 
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900' 
                                : isWrongPosition 
                                  ? 'border-rose-500 bg-rose-50' 
                                  : disabled 
                                    ? 'bg-slate-50 border-slate-200' 
                                    : snapshot.isDragging 
                                      ? 'border-blue-500 bg-blue-50 shadow-lg z-50' 
                                      : 'bg-white hover:border-blue-300 shadow-sm border-slate-200'}
                            `}
                          >
                            {!disabled && (
                               <div 
                                 {...provided.dragHandleProps}
                                 className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors shrink-0"
                               >
                                 <GripVertical className="w-5 h-5" />
                               </div>
                            )}
                            <div className="font-bold text-slate-400 w-6 text-center shrink-0">{idx + 1}</div>
                            <div className="flex-1 min-w-0">
                              {renderOptionContent(option)}
                            </div>
                            
                            {!disabled && (
                               <div className="flex flex-col gap-1 w-6 shrink-0 ml-auto">
                                <button 
                                  type="button" 
                                  onClick={() => moveItem(idx, 'up')}
                                  disabled={idx === 0}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-400 disabled:opacity-30"
                                >
                                  <ArrowUp className="w-4 h-4"/>
                                </button>
                                <button 
                                  type="button" 
                                  onClick={() => moveItem(idx, 'down')}
                                  disabled={idx === currentOrder.length - 1}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-400 disabled:opacity-30"
                                >
                                  <ArrowDown className="w-4 h-4"/>
                                </button>
                               </div>
                            )}
                            {showFeedback && (
                              <div className={`shrink-0 flex items-center justify-center w-6 h-6 rounded-full border-2 ml-2 ${isCorrectPosition ? 'border-emerald-500 bg-emerald-500' : 'border-rose-500 bg-rose-500'}`}>
                                {isCorrectPosition ? <Check className="w-4 h-4 text-white" /> : <X className="w-4 h-4 text-white" />}
                              </div>
                            )}
                          </div>
                        )}
                      </Draggable>
                    );
                  })}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>
      </div>
    );
  },

  extractAnswersFromSmartImport: (item) => {
    // For Ordering, the smart import gives us correct order implicitly if the AI returned them 
    // but typically we can assume the provided options array is in the correct order.
    return {
      options: item.options || [],
      correctAnswer: (item.options || []).map((_, i: number) => i)
    };
  }
};
