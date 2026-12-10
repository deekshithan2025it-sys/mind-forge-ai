// Lesson outlines matched to the topic, so the steps change with the subject.
export interface OutlineItem {
  name: string;
  focus: string;
  practice: string;
}

export const GENERIC_OUTLINE: OutlineItem[] = [
  { name: 'Foundations', focus: 'the core definitions and the problem the topic solves', practice: 'write a one-paragraph definition in your own words' },
  { name: 'Core Concepts', focus: 'the main building blocks and how they relate', practice: 'draw a simple diagram linking three building blocks' },
  { name: 'Key Terminology', focus: 'the vocabulary professionals use every day', practice: 'build a glossary of ten terms with examples' },
  { name: 'Tools and Methods', focus: 'the tools and methods used in practice', practice: 'choose one tool and list when you would use it' },
  { name: 'Worked Example', focus: 'a complete example walked through from start to finish', practice: 'rework the example with different inputs' },
  { name: 'Guided Practice', focus: 'applying the method with guidance at each stage', practice: 'follow a checklist and record each decision' },
  { name: 'Applied Scenario', focus: 'using the topic to solve a realistic scenario', practice: 'write a short plan for a realistic situation' },
  { name: 'Analysis and Evaluation', focus: 'judging what works, what fails and why', practice: 'compare two approaches and justify your choice' },
  { name: 'Real-World Project', focus: 'delivering a small end-to-end project', practice: 'produce a deliverable and a short write-up' },
  { name: 'Reflection and Mastery', focus: 'consolidating learning and planning next steps', practice: 'write a reflection on your strongest and weakest areas' },
];

const OUTLINES: { match: RegExp; steps: OutlineItem[] }[] = [
  {
    match: /\bpython\b/i,
    steps: [
      { name: 'Introduction', focus: 'what Python is and how to run your first program', practice: 'print a greeting and explain what the interpreter does' },
      { name: 'Syntax and Variables', focus: 'indentation, variables and basic data types', practice: 'store values in variables and print their types' },
      { name: 'Input and Output', focus: 'reading user input and formatting output', practice: 'ask for two numbers and print their sum' },
      { name: 'Operators', focus: 'arithmetic, comparison and logical operators', practice: 'predict and check the result of a set of expressions' },
      { name: 'Conditionals and Loops', focus: 'if statements, for loops and while loops', practice: 'print the even numbers from 1 to 20 using a loop' },
      { name: 'Functions', focus: 'defining functions, parameters and return values', practice: 'write a function that returns the largest of three numbers' },
      { name: 'Lists, Tuples and Dictionaries', focus: 'storing and processing collections of data', practice: 'count word frequencies using a dictionary' },
      { name: 'Strings and Files', focus: 'string methods and reading or writing files', practice: 'write a function that reverses a string' },
      { name: 'Error Handling', focus: 'try and except blocks and handling bad input', practice: 'write a number parser that handles invalid input' },
      { name: 'Mini Project', focus: 'combining the skills into one complete program', practice: 'build a number guessing game' },
    ],
  },
  {
    match: /\b(artificial intelligence|ai)\b/i,
    steps: [
      { name: 'What Is AI', focus: 'what artificial intelligence means and where it is used', practice: 'list five AI systems you use and what each one does' },
      { name: 'Machine Learning', focus: 'learning patterns from examples instead of writing rules', practice: 'explain the difference between a rule and a learned pattern' },
      { name: 'Deep Learning', focus: 'neural networks with many layers', practice: 'describe how layers turn pixels into an object label' },
      { name: 'Tokens and Embeddings', focus: 'how text is split into tokens and turned into numbers', practice: 'split a sentence into tokens and explain each one' },
      { name: 'Models and Parameters', focus: 'what a model is and what its parameters store', practice: 'explain what a model learns and what its parameters are' },
      { name: 'Training and Inference', focus: 'how a model learns, and how it is used to predict', practice: 'describe one training loop and one prediction step' },
      { name: 'Prompting Language Models', focus: 'how to give instructions that get useful answers', practice: 'write three prompts for one task and compare the answers' },
      { name: 'Evaluating AI Output', focus: 'checking accuracy, errors and hallucinations', practice: 'test an answer against a known fact and record the result' },
      { name: 'Responsible AI', focus: 'bias, privacy and human oversight', practice: 'list the risks of one AI tool and a safeguard for each' },
      { name: 'Build a Small AI App', focus: 'connecting a model to a simple working app', practice: 'build a small chatbot or classifier and show its screen' },
    ],
  },
  {
    match: /\b(laptop|computer|notebook)\b/i,
    steps: [
      { name: 'Laptop Components', focus: 'the main parts inside a laptop and what they do', practice: 'name each main component and its job' },
      { name: 'Choosing a Laptop', focus: 'reading specifications and matching them to needs', practice: 'compare two laptops for one use case' },
      { name: 'Setup and Updates', focus: 'first-time setup, drivers and system updates', practice: 'write the steps to set up a laptop and check for updates' },
      { name: 'Battery and Power', focus: 'battery health, charging and power settings', practice: 'write the steps to check battery health and reduce drain' },
      { name: 'Troubleshooting Performance', focus: 'finding what slows a laptop down', practice: 'write the steps to find the process using the most memory' },
      { name: 'Storage and Backups', focus: 'disk space, file backups and recovery', practice: 'write the steps to free disk space and back up files' },
      { name: 'Wi-Fi and Networking', focus: 'connecting to networks and fixing connection faults', practice: 'write the steps to diagnose a Wi-Fi connection problem' },
      { name: 'Security Basics', focus: 'passwords, updates and protection from malware', practice: 'write the steps to secure a laptop for everyday use' },
      { name: 'Hardware Care', focus: 'cleaning, heat and handling to avoid damage', practice: 'write the steps to clean a keyboard and check for overheating' },
      { name: 'Diagnose and Report', focus: 'combining the skills to diagnose a real fault', practice: 'diagnose one fault on a laptop and write a report' },
    ],
  },
  {
    match: /\b(excel|spreadsheet)\b/i,
    steps: [
      { name: 'Introduction to Spreadsheets', focus: 'workbooks, sheets, rows and columns', practice: 'enter a small table and describe its structure' },
      { name: 'Cells and Formatting', focus: 'cell references and formatting numbers and dates', practice: 'format a table of prices as currency' },
      { name: 'Formulas', focus: 'writing formulas with references and operators', practice: 'write a formula that calculates a total with a tax rate' },
      { name: 'Core Functions', focus: 'SUM, AVERAGE, IF and COUNTIF', practice: 'use IF to label sales above or below a target' },
      { name: 'Lookup Functions', focus: 'VLOOKUP and INDEX MATCH', practice: 'look up a price from a product table' },
      { name: 'Sorting and Filtering', focus: 'organising and narrowing data', practice: 'filter a list to show one region only' },
      { name: 'Pivot Tables', focus: 'summarising large tables', practice: 'build a pivot table of sales by month' },
      { name: 'Charts', focus: 'choosing and building clear charts', practice: 'chart monthly sales and label the axes' },
      { name: 'Data Cleaning', focus: 'removing duplicates and fixing inconsistent entries', practice: 'clean a list of names with duplicates and extra spaces' },
      { name: 'Dashboard Project', focus: 'combining the skills into one summary dashboard', practice: 'build a one-page sales summary' },
    ],
  },
];

export function outlineFor(topic: string): OutlineItem[] {
  const found = OUTLINES.find((o) => o.match.test(topic));
  return found ? found.steps : GENERIC_OUTLINE;
}
