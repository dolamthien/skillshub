import { QuestionPlugin } from './types';
import { SingleChoicePlugin } from './plugins/singleChoice';
import { MultipleChoicePlugin } from './plugins/multipleChoice';
import { TrueFalsePlugin } from './plugins/trueFalse';
import { FillBlankPlugin } from './plugins/fillBlank';
import { OrderingPlugin } from './plugins/ordering';
import { MatchingPlugin } from './plugins/matching';
import { QuestionType } from '../../types';

// Map of registered plugins
const plugins = new Map<string, QuestionPlugin>();

// Register default plugins
[
  SingleChoicePlugin,
  MultipleChoicePlugin,
  TrueFalsePlugin,
  FillBlankPlugin,
  OrderingPlugin,
  MatchingPlugin
].forEach(plugin => plugins.set(plugin.type, plugin));

export const QuestionRegistry = {
  getPlugin: (type: string | QuestionType): QuestionPlugin | undefined => {
    return plugins.get(type);
  },
  
  getAllPlugins: (): QuestionPlugin[] => {
    return Array.from(plugins.values());
  },
  
  registerPlugin: (plugin: QuestionPlugin) => {
    plugins.set(plugin.type, plugin);
  }
};
