import type { DiagramId, Faq } from '../types';

// Diagrams and common questions for each Artificial Intelligence step, keyed by step name.
export const AI_EXTRAS: Record<string, { diagram?: DiagramId; faqs: Faq[] }> = {
  Foundations: {
    diagram: 'ai-nested',
    faqs: [
      { q: 'Is AI the same as machine learning?', a: 'No. AI is the broad goal of making machines behave intelligently. Machine learning is one method for achieving it, in which systems learn from data instead of following hand-written rules. Think of AI as the whole subject and machine learning as its most successful toolbox. Deep learning sits inside machine learning.' },
      { q: 'Why is everyone talking about AI now?', a: 'Three things came together: huge amounts of digital data, cheap and powerful processors (especially graphics chips), and better learning algorithms. When all three are present, systems that learn from examples improve dramatically, which is why speech recognition, translation and image recognition became part of everyday products.' },
    ],
  },
  'Core Concepts': {
    diagram: 'rules',
    faqs: [
      { q: 'How does a machine learn from examples?', a: 'The model starts with random guesses. For each example it compares its prediction with the correct label, measures the error, and nudges its internal numbers to reduce that error next time. Repeated over thousands of examples, these small corrections turn guesses into a useful pattern.', diagram: 'ml-learning' },
      { q: 'What makes deep learning "deep"?', a: 'The number of layers. Each layer takes the output of the previous one and builds a more abstract description. Early layers may detect simple edges, middle layers combine them into parts, and final layers recognise whole objects. This stacking lets deep networks handle images, sound and text.', diagram: 'neural-layers' },
    ],
  },
  'Key Terminology': {
    diagram: 'data-split',
    faqs: [
      { q: 'Why can\'t I test a model on the data it trained on?', a: 'Because the model has already seen those answers and may simply have memorised them. A good score then tells you little about new data. A separate test set, which the model never saw, is the honest way to estimate real-world performance.' },
      { q: 'How do I tell whether a model is overfitting?', a: 'Compare training and validation performance. If training accuracy is very high but validation accuracy is much lower, the model is memorising rather than learning. Remedies include collecting more data, choosing a simpler model, and using regularisation.' },
    ],
  },
  'Tools and Methods': {
    diagram: 'workflow',
    faqs: [
      { q: 'Do I need to learn every library?', a: 'No. Choose a small set and go deep: pandas for data, scikit-learn for classic models, and one deep learning framework when you need neural networks. Libraries change over time, but the concepts behind them stay the same.' },
      { q: 'Why does data cleaning take so much time?', a: 'Real data has missing values, duplicates, inconsistent spellings and wrong entries. Models trust the data they receive, so messy input produces unreliable output. Cleaning is unglamorous, but it decides how good the final model can become.' },
    ],
  },
  'Worked Example': {
    diagram: 'spam-pipeline',
    faqs: [
      { q: 'Why convert words into counts instead of keeping the text?', a: 'Mathematical models work with numbers. Counting words turns each email into a fixed-length list of values, so the model can compare emails and learn which word patterns signal spam. It ignores word order, which is a simplification, but it works surprisingly well for many tasks.' },
      { q: 'What does a probability of 0.92 actually mean?', a: 'The model estimates a 92 per cent likelihood that the email is spam, based on patterns in its training data. It is a confidence estimate, not a guarantee. The system then compares the number with a threshold, such as 0.5, to decide the final label.' },
    ],
  },
  'Guided Practice': {
    diagram: 'training-loop',
    faqs: [
      { q: 'What is gradient descent in simple words?', a: 'It is a way of walking downhill on the error. The model checks which direction would reduce the error most, takes a small step, and repeats. The step size is the learning rate: too large and you overshoot the bottom, too small and training crawls.' },
      { q: 'When should I care more about precision than recall?', a: 'When a false alarm is costly. A fraud system that blocks legitimate payments frustrates customers, so precision matters most there. When missing a case is costly, such as in a disease screening, recall matters more. The confusion matrix shows both numbers at once.', diagram: 'confusion-matrix' },
    ],
  },
  'Applied Scenario': {
    diagram: 'chatbot-flow',
    faqs: [
      { q: 'Why not let a chatbot answer everything with a language model?', a: 'Fluent answers can still be wrong. Grounding answers in approved documents and escalating uncertain cases keeps the bot trustworthy. The goal is help that customers can rely on, not an answer that merely sounds confident.' },
      { q: 'How do I choose the confidence threshold?', a: 'Test on real conversations. Raise the threshold when a wrong answer is costly, and lower it when escalating too often overloads human agents. Review a sample of answered and escalated conversations regularly and adjust.' },
    ],
  },
  'Analysis and Evaluation': {
    diagram: 'bias-groups',
    faqs: [
      { q: 'Can a model be biased even if nobody intended it?', a: 'Yes. Bias can come from historical data, from which outcomes were labelled as success, and from features that act as stand-ins for sensitive attributes. Good intentions are not enough; measuring performance for each group is what reveals bias.' },
      { q: 'What does a fair model mean?', a: 'There is no single definition. Some measures require equal error rates across groups; others require equal rates of positive predictions. Choosing a definition is an ethical and business decision, and the trade-offs should be stated openly.' },
    ],
  },
  'Real-World Project': {
    diagram: 'project-pipeline',
    faqs: [
      { q: 'How big should my first project be?', a: 'Small enough to finish in a few weeks, with a clear question and a dataset you can explain. A finished, modest project teaches more than an unfinished, ambitious one.' },
      { q: 'What should my report include?', a: 'The problem, the data and its limits, the baseline, the final model, metrics on held-out data, examples of failure, and what you would do next. Honest limitations build trust with readers.' },
    ],
  },
  'Reflection and Mastery': {
    faqs: [
      { q: 'How do I keep learning after this journey?', a: 'Build small projects regularly, reread the lessons you found hardest, explain concepts aloud as if teaching someone, and follow reputable sources. Consistent practice beats occasional intensity.' },
      { q: 'What are the main risks of AI?', a: 'AI brings real risks, including bias, privacy loss, misinformation and over-reliance on automated decisions, alongside real benefits. Responsible practice means designing with safeguards, transparency and human oversight, and being honest about limits.' },
    ],
  },
};
