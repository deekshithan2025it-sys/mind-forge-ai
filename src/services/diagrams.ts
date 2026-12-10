import type { DiagramId } from '../types';

export type DiagramDef =
  | { kind: 'flow'; title: string; steps: string[] }
  | { kind: 'nested'; title: string; labels: string[] }
  | { kind: 'matrix'; title: string; rows: string[]; cols: string[]; cells: number[][]; names: string[][] };

export const DIAGRAMS: Record<DiagramId, DiagramDef> = {
  'ai-nested': { kind: 'nested', title: 'How the three fields fit together', labels: ['Artificial Intelligence', 'Machine Learning', 'Deep Learning'] },
  rules: { kind: 'flow', title: 'Rule-based system', steps: ['A person writes if-then rules', 'The program applies the rules to each input', 'Output is produced only for cases the rules anticipated'] },
  'ml-learning': { kind: 'flow', title: 'Machine learning', steps: ['Labelled examples (inputs plus correct answers)', 'Learning algorithm searches for a pattern', 'Trained model', 'New input leads to a predicted answer'] },
  'neural-layers': { kind: 'flow', title: 'Layers in a deep network', steps: ['Input: raw pixels', 'Early layer: edges', 'Middle layer: shapes and parts', 'Final layer: object label'] },
  'data-split': { kind: 'flow', title: 'Splitting the data honestly', steps: ['All labelled data (100%)', 'Training set (about 80%): the model learns from it', 'Validation set (about 10%): choose settings', 'Test set (about 10%): final, unbiased score'] },
  workflow: { kind: 'flow', title: 'The standard machine learning workflow', steps: ['Define the problem', 'Collect and clean data', 'Split into training and test sets', 'Choose and train a model', 'Evaluate on held-out data', 'Deploy and monitor'] },
  'spam-pipeline': { kind: 'flow', title: 'From email to decision', steps: ['Email text', 'Bag-of-words counts', 'Logistic regression', 'Spam probability (0 to 1)', 'Above threshold: spam folder'] },
  'training-loop': { kind: 'flow', title: 'The training loop (repeated many times)', steps: ['Predict', 'Measure the error with a loss function', 'Adjust parameters with gradient descent', 'Predict again with improved parameters'] },
  'confusion-matrix': {
    kind: 'matrix',
    title: 'Confusion matrix for a spam filter',
    rows: ['Actually spam', 'Actually not spam'],
    cols: ['Predicted spam', 'Predicted not spam'],
    cells: [[40, 5], [10, 45]],
    names: [['True positive', 'False negative'], ['False positive', 'True negative']],
  },
  'chatbot-flow': { kind: 'flow', title: 'Chatbot decision flow', steps: ['Customer message', 'Intent classification', 'Confidence check', 'Confident: answer from an approved source', 'Uncertain: escalate to a human agent'] },
  'bias-groups': { kind: 'flow', title: 'How bias enters and is detected', steps: ['Training data reflects past decisions', 'Model learns the pattern, including unfair ones', 'Error rates differ between groups', 'Measure per group, then fix data or design'] },
  'project-pipeline': { kind: 'flow', title: 'An end-to-end project', steps: ['Problem and success metric', 'Data preparation', 'Baseline model', 'Improved model', 'Honest report and demonstration'] },
};
