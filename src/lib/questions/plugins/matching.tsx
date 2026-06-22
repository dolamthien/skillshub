import React from 'react';
import { QuestionPlugin } from '../types';
import { QuestionType } from '../../../types';
import { Columns } from 'lucide-react';
import { MatchingEditor } from '../components/MatchingEditor';
import { renderQuestionContent, renderOptionContent } from '../components/SharedViewer';
import { Check, X, GripVertical } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

export const MatchingPlugin: QuestionPlugin = {
  type: QuestionType.MATCHING,
  label: 'Matching',
  icon: Columns,

  getDefaultCorrectAnswer: () => [], 

  getCleanDataBeforeSave: ({ qOptions, qCorrect }) => {
    // Both are arrays of QuestionOption objects
    const validLefts: any[] = [];
    const validRights: any[] = [];
    
    qOptions.forEach((leftOpt, idx) => {
       const rightOpt = qCorrect[idx];
       if (!rightOpt) return;
       // keep if at least text or image isn't empty on BOTH sides
       const leftValid = leftOpt.text?.trim() || leftOpt.imageUrl?.trim();
       const rightValid = rightOpt.text?.trim() || rightOpt.imageUrl?.trim();
       if (leftValid || rightValid) {
         validLefts.push({ ...leftOpt, text: leftOpt.text?.trim() || '', imageUrl: leftOpt.imageUrl?.trim() || '' });
         validRights.push({ ...rightOpt, text: rightOpt.text?.trim() || '', imageUrl: rightOpt.imageUrl?.trim() || '' });
       }
    });

    return {
      options: validLefts,
      correctAnswer: validRights // We save right items in correctAnswer
    };
  },

  renderEditor: (props) => {
    return <MatchingEditor {...props} />;
  },

  isAnswerCorrect: (question, userAnswer) => {
    const uArr = (userAnswer as string[]) || [];
    const cArr = (question.correctAnswer as any[]) || [];
    if (uArr.length !== cArr.length) return false;
    return uArr.every((v, i) => v === cArr[i].id);
  },

  renderViewer: ({ question, selectedAnswer, onAnswerChange, disabled, showFeedback }) => {
    const leftItems = question.options || [];
    const rightItems = question.correctAnswer || [];

    const defaultOrderIds = React.useMemo(() => {
       const initial = rightItems.map((r: any) => r.id);
       let seed = question.id ? question.id.charCodeAt(0) : 0;
       return initial.sort((a: any, b: any) => {
         seed = (seed * 9301 + 49297) % 233280;
         const rnd1 = seed / 233280;
         seed = (seed * 9301 + 49297) % 233280;
         const rnd2 = seed / 233280;
         return rnd1 - rnd2;
       });
    }, [question.id, rightItems]);

    const currentOrderIds = (selectedAnswer as string[])?.length === rightItems.length ? (selectedAnswer as string[]) : defaultOrderIds;

    React.useEffect(() => {
      if (!selectedAnswer || (selectedAnswer as string[]).length !== currentOrderIds.length) {
        onAnswerChange(currentOrderIds);
      }
    }, [currentOrderIds, selectedAnswer, onAnswerChange]);

    const handleDragEnd = (result: DropResult) => {
       if (disabled) return;
       if (!result.destination) return;
       const sourceIndex = result.source.index;
       const destinationIndex = result.destination.index;
       if (sourceIndex === destinationIndex) return;

       const newOrderIds = Array.from(currentOrderIds);
       const [reorderedItem] = newOrderIds.splice(sourceIndex, 1);
       newOrderIds.splice(destinationIndex, 0, reorderedItem);
       onAnswerChange(newOrderIds);
    };

    return (
      <div className="space-y-6">
        {renderQuestionContent(question.content)}
        <div className="space-y-2">
          <div className="text-sm text-slate-500 font-medium mb-3">Match the items:</div>
          
          <div className="flex gap-4">
            {/* Left Column (Static) */}
             <div className="flex-1 space-y-3">
               {leftItems.map((left: any, idx: number) => (
                 <div key={left.id || idx} className="h-16 flex items-center px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 relative">
                   <div className="flex-1 min-w-0">{renderOptionContent(left)}</div>
                 </div>
               ))}
             </div>

             {/* Right Column (Draggable) */}
             <div className="flex-1">
               <DragDropContext onDragEnd={handleDragEnd}>
                 <Droppable droppableId="matching-rights" isDropDisabled={disabled}>
                   {(provided) => (
                     <div 
                       className="space-y-3"
                       ref={provided.innerRef}
                       {...provided.droppableProps}
                     >
                       {currentOrderIds.map((rightId: string, idx: number) => {
                         const rightOption = rightItems.find((r: any) => r.id === rightId);
                         if (!rightOption) return null;

                         const isCorrectPosition = showFeedback && rightItems[idx]?.id === rightId;
                         const isWrongPosition = showFeedback && !isCorrectPosition;

                         return (
                           <Draggable key={rightId} draggableId={rightId} index={idx} isDragDisabled={disabled}>
                             {(provided, snapshot) => (
                               <div
                                 ref={provided.innerRef}
                                 {...provided.draggableProps}
                                 style={{ ...provided.draggableProps.style }}
                                 className={`
                                   h-16 flex items-center gap-2 px-3 py-3 rounded-xl border-2 relative
                                   ${isCorrectPosition 
                                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900' 
                                      : isWrongPosition 
                                        ? 'border-rose-500 bg-rose-50' 
                                        : disabled 
                                          ? 'bg-white border-slate-200' 
                                          : snapshot.isDragging 
                                            ? 'border-blue-500 bg-blue-50 shadow-lg z-50' 
                                            : 'bg-white hover:border-blue-300 shadow-sm border-slate-200'}
                                 `}
                               >
                                 {!disabled && (
                                   <div 
                                      {...provided.dragHandleProps}
                                      className="cursor-grab active:cursor-grabbing p-1 -ml-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors"
                                    >
                                     <GripVertical className="w-5 h-5"/>
                                   </div>
                                 )}
                                 <div className="flex-1 min-w-0">
                                   {renderOptionContent(rightOption)}
                                 </div>
                                 {showFeedback && (
                                    <div className={`absolute -right-3 top-1/2 -translate-y-1/2 rounded-full border-2 ${isCorrectPosition ? 'border-emerald-500 bg-emerald-500' : 'border-rose-500 bg-rose-500'}`}>
                                       {isCorrectPosition ? <Check className="w-4 h-4 text-white m-[0.125rem]" /> : <X className="w-4 h-4 text-white m-[0.125rem]" />}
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
        </div>
      </div>
    );
  },

  extractAnswersFromSmartImport: (item) => {
    return {
      options: item.options || [],
      correctAnswer: item.options?.map((_: any, i: number) => ({ id: `R${i}` })) || []
    };
  }
};
