import type { Lesson } from '../types';

// Hand-written teaching content for Artificial Intelligence.
// Other topics use the structured generator in simulatedAI.ts.
export interface CurriculumStep {
  name: string;
  focus: string;
  practice: string;
  objective: string;
  activity: string;
  lesson: Lesson;
}

export const AI_CURRICULUM: CurriculumStep[] = [
  {
    name: 'Foundations',
    focus: 'what artificial intelligence is and what it is not',
    practice: 'list five everyday systems that use AI and the goal each one serves',
    objective: 'Explain what artificial intelligence means and recognise it in everyday technology.',
    activity: 'List five everyday technologies you used today, mark which involve AI, and state the goal each one serves.',
    lesson: {
      overview: 'Artificial intelligence (AI) is the field of building systems that perform tasks normally requiring human intelligence, such as recognising speech, understanding language, and making decisions. Let us build a clear picture of what that really means.',
      sections: [
        { heading: 'What does "intelligent" mean here?', body: 'An AI system is intelligent in a practical sense when it does three things: it perceives its environment, reasons about what it perceives, and acts to reach a goal. A household thermostat is a simple example. It senses the temperature, compares it with the target you set, and switches the heating on or off. Modern AI follows the same loop, but its perception is far richer (images, language, sound) and its decisions are far more flexible.' },
        { heading: 'A short history', body: 'The term was coined for a 1956 workshop at Dartmouth College. Early programs relied on hand-written rules. They worked in narrow, tidy settings but struggled with the messiness of real life. Periods of excitement were followed by "AI winters" when funding dried up. Progress accelerated once large datasets and powerful computers made learning from examples practical.' },
        { heading: 'Narrow AI versus general AI', body: 'Every AI system in use today is narrow: it can be excellent at one kind of task, such as translating text or detecting fraud, but it cannot transfer that skill to unrelated tasks. Artificial general intelligence, a system with human-level flexibility across all tasks, remains a research goal rather than a present reality. Keeping this distinction clear prevents a lot of confusion in news and marketing.' },
      ],
      keyPoints: [
        'AI systems sense, reason and act toward goals.',
        'Most AI in use today is narrow, designed for specific tasks.',
        'Learning from data is the reason modern AI works so well.',
      ],
      example: 'A music app suggests songs. It observes which tracks you play and skip, compares your behaviour with patterns across many listeners, and recommends tracks you are likely to enjoy. No engineer wrote a rule for each listener; the system learned the pattern from data.',
      takeaways: [
        'AI is best understood as goal-directed sensing, reasoning and acting.',
        'Narrow AI is what exists today; general AI is still a research goal.',
      ],
    },
  },
  {
    name: 'Core Concepts',
    focus: 'the three main approaches: rules, machine learning and deep learning',
    practice: 'decide which approach suits a given problem and justify the choice',
    objective: 'Distinguish rule-based systems, machine learning and deep learning.',
    activity: 'For three problems (sorting email, predicting house prices, recognising faces), choose rules, classic machine learning or deep learning, and justify each choice.',
    lesson: {
      overview: 'Three approaches sit inside AI, and understanding how they relate is the foundation for everything that follows. Think of them as nested circles: deep learning is a kind of machine learning, and machine learning is one way of building AI.',
      sections: [
        { heading: 'Rule-based systems', body: 'In a rule-based system, a person writes explicit if-then rules. A spam filter that blocks any message containing the phrase "free money" is rule-based. Rules are easy to explain and check, but they must anticipate every case. Spammers quickly rephrase their messages, and the rule list grows endlessly.' },
        { heading: 'Machine learning', body: 'Machine learning replaces hand-written rules with examples. You provide many inputs with their correct answers, and an algorithm searches for a pattern that maps inputs to outputs. The learned pattern is called a model. Most practical AI today is machine learning, because it adapts when the data changes and no one has to write every rule.' },
        { heading: 'Deep learning', body: 'Deep learning is a subset of machine learning that uses neural networks with many layers. Each layer transforms its input into a more abstract representation. In an image, pixels become edges, edges become shapes, and shapes become recognisable objects. Deep learning powers image recognition, speech recognition and large language models, but it usually needs large amounts of data and substantial computing power.' },
      ],
      keyPoints: [
        'Rules are written by people; machine learning learns patterns from data.',
        'Deep learning is machine learning with many-layered neural networks.',
        'Choose the simplest approach that solves the problem reliably.',
      ],
      example: 'To detect cats in photos, a rule-based approach would need hand-written rules for ears, whiskers and fur, which fail on unusual angles. A deep learning model trained on thousands of labelled photos learns these visual features on its own.',
      takeaways: [
        'Start with the simplest method that works; add complexity only when needed.',
        'Machine learning learns from data, and deep learning is its most powerful branch.',
      ],
    },
  },
  {
    name: 'Key Terminology',
    focus: 'the vocabulary of data, models, training and evaluation',
    practice: 'define key terms and explain each with an everyday analogy',
    objective: 'Use the core vocabulary of AI correctly: features, labels, models, training, and overfitting.',
    activity: 'Build a glossary of ten terms from this lesson, each with a one-sentence definition and an everyday analogy.',
    lesson: {
      overview: 'AI has a precise vocabulary. Knowing these terms lets you read research papers, follow tutorials, and communicate clearly with engineers. Each term names an idea you will meet again and again.',
      sections: [
        { heading: 'Data, features and labels', body: 'Data is the raw information a system learns from. A feature is a measurable property used as input, such as a house\'s size or number of rooms. A label is the known correct answer in supervised learning, such as the price the house actually sold for. Features go in; labels are what the model learns to predict.' },
        { heading: 'Training, validation and testing', body: 'The training set teaches the model. The validation set helps you choose settings such as model type or complexity. The test set stays hidden until the very end and estimates performance on unseen cases. Mixing these sets together is one of the most common reasons for results that look better than they really are.' },
        { heading: 'Overfitting and underfitting', body: 'A model that memorises quirks of its training examples is overfitting: it scores brilliantly on training data but fails on new data. A model that is too simple to capture the real pattern is underfitting, and it performs poorly everywhere. Good practice aims for a model that learns the general pattern, not the individual examples.' },
      ],
      keyPoints: [
        'Features are inputs; labels are the correct answers the model learns.',
        'Keep test data separate from training data.',
        'Overfitting means memorising; underfitting means not learning enough.',
      ],
      example: 'A model predicts exam results almost perfectly for last year\'s students but poorly for this year\'s. It has most likely overfitted: it learned quirks of the old data instead of the real relationship between study habits and results.',
      takeaways: [
        'Precise vocabulary prevents confusion and speeds up learning.',
        'Always evaluate a model on data it never saw during training.',
      ],
    },
  },
  {
    name: 'Tools and Methods',
    focus: 'the Python toolkit and the standard machine learning workflow',
    practice: 'map each stage of the workflow to the tool used for it',
    objective: 'Describe the standard AI workflow and the tools used at each stage.',
    activity: 'Write a plan listing each workflow stage for a problem of your choice, naming the library you would use at each stage.',
    lesson: {
      overview: 'Practitioners share a common toolkit: a programming language, a set of libraries, and a repeatable workflow. Learning the workflow matters more than memorising any single tool, because tools change while the workflow stays stable.',
      sections: [
        { heading: 'Python and its libraries', body: 'Python dominates AI because its syntax is readable and its ecosystem is rich. NumPy handles arrays of numbers. Pandas handles tables of data. Matplotlib draws charts. Scikit-learn provides classic machine learning algorithms. PyTorch and TensorFlow build deep learning models. You do not need all of them at once; start with pandas and scikit-learn.' },
        { heading: 'The standard workflow', body: 'A typical project follows this order: define the problem, collect and clean the data, split it into training and test sets, choose a model, train it, evaluate it, and finally deploy and monitor it. Data preparation often takes more than half of the total effort, and data quality limits what any model can achieve.' },
        { heading: 'Start with a baseline', body: 'Before trying sophisticated models, build a simple baseline, such as predicting the most common answer or using a basic linear model. The baseline gives you a reference point. Add complexity only when the baseline falls short, and always compare new models against it so you know whether the extra effort truly helps.' },
      ],
      keyPoints: [
        'Python plus pandas, NumPy and scikit-learn forms a strong core toolkit.',
        'Follow the workflow in order: problem, data, model, evaluation, deployment.',
        'Always build a baseline before adding complexity.',
      ],
      example: 'To predict customer churn, an analyst loads a table with pandas, fills in missing values, trains a logistic regression as the baseline, and only then tries a more complex model to see whether it beats the baseline.',
      takeaways: [
        'Learn the workflow first; tools can be picked up as needed.',
        'Data quality sets the ceiling on model quality.',
      ],
    },
  },
  {
    name: 'Worked Example',
    focus: 'building a spam classifier from start to finish',
    practice: 'trace a complete example through every stage of the workflow',
    objective: 'Follow a complete machine learning project, from raw text to a measured result.',
    activity: 'Take ten sample messages, label each as spam or not spam, count the most frequent words, and predict which words would most strongly signal spam.',
    lesson: {
      overview: 'Ideas become clear when you watch them in action. We follow one complete example, a spam classifier, to see every stage of a machine learning project in order.',
      sections: [
        { heading: 'The problem', body: 'Given an email, predict whether it is spam (labelled 1) or not spam (labelled 0). Our training data is a collection of past emails that users have already marked as spam or legitimate. The labels are the answers the model will learn to reproduce.' },
        { heading: 'Turning text into features', body: 'A computer cannot read words the way you do, so we convert each email into numbers. A bag-of-words representation counts how often each word appears. Words such as "winner", "urgent" or "claim" tend to have high counts in spam, and those counts become the features the model uses.' },
        { heading: 'Training and checking the result', body: 'We split the emails 80/20 into training and test sets, train a logistic regression on the training part, and measure its accuracy on the test part. Suppose accuracy is 96 per cent. That sounds excellent, but if only 4 per cent of emails are spam, a model that labels everything as "not spam" would also score 96 per cent. So we also examine precision and recall, which we will study in detail later.' },
      ],
      keyPoints: [
        'Text must be converted into numbers before a model can use it.',
        'Split the data before training so that the test set stays honest.',
        'Accuracy alone can be misleading when one class is rare.',
      ],
      example: 'The email "Claim your free prize now" contains the words "claim", "free" and "prize", which the model has learned to associate with spam. It outputs a spam probability of 0.92, so the email is moved to the spam folder.',
      takeaways: [
        'Every machine learning project follows the same pipeline.',
        'Always check metrics beyond accuracy, especially with rare outcomes.',
      ],
    },
  },
  {
    name: 'Guided Practice',
    focus: 'the training loop, performance metrics and ways to improve a model',
    practice: 'calculate precision, recall and accuracy from a confusion matrix',
    objective: 'Explain how models learn and measure performance with precision, recall and the confusion matrix.',
    activity: 'Using a confusion matrix with 40 true positives, 10 false positives, 5 false negatives and 45 true negatives, calculate precision, recall and accuracy, then explain which error is costlier for a spam filter.',
    lesson: {
      overview: 'Now you practise the cycle at the heart of machine learning: train, measure, and improve. Each pass through this cycle teaches the model a little more and tells you where to look next.',
      sections: [
        { heading: 'The learning loop', body: 'A model makes predictions. A loss function measures how wrong they are. An optimisation method, most commonly gradient descent, adjusts the model\'s parameters to reduce that error. Repeating this loop over many examples is training. Picture a hiker on a foggy hillside who feels the slope under their feet and takes a small step downhill, again and again, until the ground levels out.' },
        { heading: 'Measuring performance', body: 'Precision answers: of the emails I flagged as spam, how many really were spam? Recall answers: of all the real spam emails, how many did I catch? The F1 score balances the two. A confusion matrix lays out true positives, false positives, true negatives and false negatives, showing exactly where a model makes mistakes.' },
        { heading: 'Improving a model', body: 'Improvement usually comes from better data first, then better features, then tuned settings such as the learning rate, and finally regularisation, which discourages overly complicated models. Changing the decision threshold is another lever: a higher threshold usually increases precision and lowers recall, and the right balance depends on the cost of each kind of error.' },
      ],
      keyPoints: [
        'Loss measures error; optimisation reduces it step by step.',
        'Precision and recall often trade off against each other.',
        'Improve the data before increasing model complexity.',
      ],
      example: 'Using the matrix above, precision is 40 / 50 = 0.80, recall is 40 / 45 = 0.89, and accuracy is 85 / 100 = 0.85. For a spam filter, a false positive (a legitimate email lost) is usually costlier than a false negative (one spam email getting through).',
      takeaways: [
        'Training is iteration: measure, learn from errors, and adjust.',
        'The right metric and threshold depend on what each mistake costs.',
      ],
    },
  },
  {
    name: 'Applied Scenario',
    focus: 'designing an AI chatbot that solves a real business goal',
    practice: 'write a plan with goals, metrics, data sources and escalation rules',
    objective: 'Turn a business goal into an AI design with metrics, safeguards and a human fallback.',
    activity: 'Write a one-page plan for a chatbot in a domain of your choice, covering the goal, success metrics, data sources, escalation rules and failure cases.',
    lesson: {
      overview: 'Applying AI means connecting a model to a real goal with real constraints. A technically impressive model that does not solve the business problem is a failure, so we begin with the goal and work backwards.',
      sections: [
        { heading: 'Defining the goal', body: 'Imagine a company that wants its chatbot to answer routine questions automatically and pass complex issues to people. Success is judged by the resolution rate and customer satisfaction, not by model accuracy alone. Clear goals determine what the system must do and what it must never do.' },
        { heading: 'Choosing the approach', body: 'A retrieval-based design answers by finding the most relevant approved help article, which keeps answers accurate. A generative language model writes fluent, flexible replies but can invent facts, so it must be grounded in trusted company documents. Intent classification identifies what the customer wants, such as a refund or a password reset, and routes the request accordingly.' },
        { heading: 'Designing for failure', body: 'Every production system will sometimes be wrong. Set a confidence threshold so that uncertain answers are escalated to a human agent. Log conversations for review, limit what the bot is allowed to promise, and test deliberately with difficult or angry messages before launch.' },
      ],
      keyPoints: [
        'Begin with the user\'s goal and measure business outcomes.',
        'Choose the architecture according to the risk of a wrong answer.',
        'Plan escalation paths before launch, not after complaints arrive.',
      ],
      example: 'A customer asks about a refund. The system classifies the intent as "refund", retrieves the official refund policy, and answers from it. If the message mentions a legal dispute, a sensitive topic rule or low confidence triggers escalation to a human agent.',
      takeaways: [
        'An AI product is a system made of software, people and processes.',
        'Good design anticipates failure and makes recovery easy.',
      ],
    },
  },
  {
    name: 'Analysis and Evaluation',
    focus: 'bias, fairness and the limits of AI systems',
    practice: 'compare error rates across groups and propose fixes for disparities',
    objective: 'Evaluate AI systems critically for bias, fairness and reliability.',
    activity: 'Analyse a short table of error rates by group, identify the disparity, and propose two concrete fixes.',
    lesson: {
      overview: 'Good engineers judge AI systems critically: how well they perform, for whom they perform, and where they break. A high average score can hide serious problems, so evaluation must look deeper than a single number.',
      sections: [
        { heading: 'Where bias comes from', body: 'Models learn from historical data, so they can reproduce past inequalities. If a hiring dataset contains mostly successful hires from one group, a model may learn to favour that group. Bias also enters through how the problem is framed, which outcomes are labelled as success, and which features are included.' },
        { heading: 'Measuring fairness', body: 'Compare error rates across groups, not only overall accuracy. A model might be 95 per cent accurate overall yet miss far more cases for one group. Subgroup analysis is the standard way to reveal such gaps, and it should happen before deployment, not after harm is reported.' },
        { heading: 'Understanding limits', body: 'Models do not understand meaning the way people do; they capture statistical patterns. They can fail on inputs unlike their training data, and their confidence scores are not always trustworthy. Documenting what a system was built for, and what it was not tested on, is part of responsible practice.' },
      ],
      keyPoints: [
        'Bias flows from data, framing and design choices.',
        'Check performance for each subgroup, not just overall.',
        'Models are reliable mainly within the kinds of data they were trained on.',
      ],
      example: 'A face recognition system trained mainly on one demographic group reports high overall accuracy. Only when the team breaks results down by group does it discover that error rates for other groups are several times higher.',
      takeaways: [
        'Evaluate beyond averages and report results for every relevant group.',
        'Document limitations honestly so users can make informed decisions.',
      ],
    },
  },
  {
    name: 'Real-World Project',
    focus: 'delivering a complete AI project with a clear report',
    practice: 'define success criteria, build a baseline and write an honest report',
    objective: 'Deliver a small end-to-end AI project with clear success criteria and an honest report.',
    activity: 'Write the problem statement, success metric, data source, baseline plan and a three-paragraph report outline for your project.',
    lesson: {
      overview: 'This project brings every earlier idea together: a problem, data, a baseline, a model, honest evaluation, and clear communication. A project is finished only when someone else can understand and repeat your results.',
      sections: [
        { heading: 'Choosing a project', body: 'Pick a problem with accessible data and a measurable goal. For example, a school could predict which students will need tutoring by combining attendance records with quiz scores. The best beginner projects are small enough to finish and realistic enough to teach you something important.' },
        { heading: 'Delivering the project', body: 'Define success criteria before you start. Prepare the data, build a baseline, improve the model step by step, and record every result. Then write a report that shows the metrics, the limitations, and the next steps, and if possible share a simple demonstration that others can try.' },
        { heading: 'What good work looks like', body: 'Good work is reproducible: the steps are documented well enough for someone else to rerun them. The metrics are honest, including the weaknesses. The explanation is understandable to a non-expert. Finally, the report suggests what to do next, showing that you understand the project\'s boundaries.' },
      ],
      keyPoints: [
        'Define what success means before building anything.',
        'Always compare against a baseline.',
        'Reproducibility and honest reporting matter as much as the model itself.',
      ],
      example: 'A student predicts apartment rent from size, location and age. The report shows a baseline error of 20 per cent, an improved model at 12 per cent, and a clear note that the data covers only one city, so results may not generalise.',
      takeaways: [
        'A finished project is a clear, honest and reproducible story.',
        'Stating limitations makes your work more credible, not less.',
      ],
    },
  },
  {
    name: 'Reflection and Mastery',
    focus: 'responsible AI, continued learning and reflection on your progress',
    practice: 'reflect on your strengths and weaknesses and plan the next steps',
    objective: 'Apply responsible AI principles and plan how to keep improving.',
    activity: 'Write a reflection covering your three strongest concepts, your three weakest concepts, and a four-week study plan to close the gaps.',
    lesson: {
      overview: 'As you finish this journey, consider the responsibility that comes with building AI, and plan how you will keep learning. Technology changes quickly, but sound judgement and strong fundamentals last.',
      sections: [
        { heading: 'Responsible AI', body: 'Consider privacy, transparency, accountability and the people affected by a system\'s decisions. Ask who benefits, who could be harmed, whether people can understand and challenge decisions, and whether a human can review important outcomes. These questions belong in the design stage, not only after launch.' },
        { heading: 'Continuing the journey', body: 'Keep your fundamentals strong, since they outlast any particular tool. Read documentation and research summaries, practise on real datasets, and join communities where you can get feedback on your work. Learning is most durable when you apply it to problems you care about.' },
        { heading: 'Reflecting on your learning', body: 'Look back at your assessment results and identify the concepts that came easily and those that did not. Turn each weakness into a specific action, such as re-reading one lesson, rebuilding one example, or explaining one metric to a friend. Reflection converts experience into improvement.' },
      ],
      keyPoints: [
        'Responsibility is part of building good AI, not an afterthought.',
        'Fundamentals outlast individual tools.',
        'Regular reflection turns mistakes into progress.',
      ],
      example: 'Before deploying a loan-approval model, a team documents the training data, tests error rates across applicant groups, and keeps a human reviewer for every rejected application.',
      takeaways: [
        'Use AI responsibly by designing for fairness, privacy and human oversight.',
        'Keep learning through practice, feedback and honest reflection.',
      ],
    },
  },
];
