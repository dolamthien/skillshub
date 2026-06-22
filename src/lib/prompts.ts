import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';

export const BUILTIN_PROMPTS = {
  'smart_builder_extract_categories': `Analyze the core structure of the provided document. Additional context: "{{description}}".
Extract the primary learning categories needed. No more than 6 categories.
Response must be a JSON object with structure:
{ "categories": [{ "name": "Category Name", "description": "Description..." }] }`,

  'smart_builder_extract_skills': `Based on the document and this list of Categories:
{{categories}}
Extract the necessary Skills for testing for THESE SPECIFIC CATEGORIES. Approximately 3-6 skills per category (remove duplicates).
{{auto_instructions}}`,

  'smart_builder_generate_questions': `You are an exam generator assistant. Write questions for the document.
GENERATE A TOTAL OF {{totalCount}} QUESTIONS ACCORDING TO THE FOLLOWING REQUIREMENTS:

{{requirements}}

RETURN FORMAT:
Return a JSON array containing a total of {{totalCount}} objects. Each object (question) needs:
- _groupId: The group ID (as above)
- text: Question content
- options: [{id: "A", text: "..."}, {id: "B", text: "..."}, ...]
- correctAnswer: "A" or an array ["A", "B"] (for MULTIPLE_CHOICE)
- explanation: Detailed explanation (in Vietnamese by default unless specified otherwise)
- hints: Array of hints (strings)
- type: SINGLE_CHOICE / MULTIPLE_CHOICE / TRUE_FALSE

ABSOLUTELY DO NOT include document position references (e.g., 'in slide 5', 'page 10', 'small text below the image', etc.) in the question, answers, explanation, or hints. Content must be independent and self-contained.`,

  'smart_data_generator_analyze': `You are a data analysis expert. Please analyze the document provided below. Additional context: "{{description}}".

      Your mission is:
      1. Deeply read and understand the document content.
      2. Summarize the main content and structure of the document.
      3. Identify "Blind Spots" (knowledge/information gaps) or important Insights contained in the document.
      4. DO NOT generate questions in this step. Only make an analysis report.

      Return the result as a JSON object with structure:
      {
        "summary": "Short summary",
        "structure": ["Part 1...", "Part 2..."],
        "blindSpots": ["Blind spot 1...", "Blind spot 2..."],
        "insights": ["Insight 1...", "Insight 2..."]
      }

      Important: Must return CORRECT JSON FORMAT.`,

  'smart_data_generator_generate': `Based on the document and the following Matrix Structure:

      {{matrix}}

      Your mission:
      1. Synthesize information from the document and create the EXACT number of questions (QTY) corresponding to EACH LINE in the Matrix. (Total questions = TOTAL REQUIREMENT: {{totalCount}} QUESTIONS).
      2. Question content must be accurate, intelligent, and helpful for testing knowledge of the required Category and Skill, at the corresponding difficulty (Level).
      3. For each question, generate results in JSON format including: 
         - text: Main content
         - options: [{ id: "A", text: "..." }, ...] (for SINGLE_CHOICE, MULTIPLE_CHOICE)
         - correctAnswer: "A" or ["A", "B"]
         - explanation: Detailed explanation
         - hints: Array of hints (0-2 hints)
         - categoryId, skillId, levelId: MUST USE THE EXACT IDs PROVIDED IN THE MATRIX ABOVE.
         - type: "SINGLE_CHOICE", "MULTIPLE_CHOICE", or "TRUE_FALSE"

      IMPORTANT NOTES:
      - ABSOLUTELY DO NOT include document position references (e.g., 'in slide 5', 'page 10', 'small text', etc.) in the question, answers, explanation, or hints. All content must be independent and self-contained.
      - ABSOLUTELY only return the JSON array, do not add introductory text.`,

  'smart_import_parse': `You are an AI assistant specialized in educational document analysis and question recognition. 
      Your mission is to extract ALL questions from the provided document.
      
      EXTRACTION RULES:
      1. Question type: SINGLE_CHOICE (1 answer), MULTIPLE_CHOICE (multiple answers), TRUE_FALSE (True/False), FILL_BLANK (Fill in the blank), ORDERING (Ordering), MATCHING (Matching).
      2. Content (text): Extract the literal question. If there is an important illustrative image, set requiresImage = true.
      3. Options (options): 
         - For SINGLE/MULTIPLE_CHOICE: List of options in the form [{ id: "A", text: "..." }, ...].
         - For TRUE_FALSE: [{ id: "True", text: "True" }, { id: "False", text: "False" }].
         - Skip options for FILL_BLANK.
      4. Answer (correctAnswer): 
         - ID of the correct choice (e.g., "A", "True") or array ["A", "B"].
         - For FILL_BLANK: Array of acceptable exact words/answers.
      5. Explanation: Write 2-3 sentences explaining the logic why the answer is correct (in Vietnamese).
      6. Hints: Provide 2-3 hints.
      
      IMPORTANT NOTES:
      ABSOLUTELY DO NOT include document position references (e.g., 'in slide 5', 'page 10', 'small text', etc.) in the question, answers, explanation, or hints. Content must be independent and self-contained.

      Return the result as a standard JSON ARRAY. ABSOLUTELY only return JSON, do not add introductory text.`,
};

export type PromptKey = keyof typeof BUILTIN_PROMPTS;

export async function getCustomPrompt(key: PromptKey, clientId?: string): Promise<string> {
  const defaultPrompt = BUILTIN_PROMPTS[key] || '';
  try {
    const q = query(
      collection(db, 'prompts'),
      where('key', '==', key)
    );
    const snap = await getDocs(q);
    
    let globalPrompt: string | undefined;
    let clientPrompt: string | undefined;

    snap.docs.forEach(doc => {
      const data = doc.data();
      if (data.clientId === clientId) {
        clientPrompt = data.userPrompt;
      } else if (!data.clientId) {
        globalPrompt = data.userPrompt;
      }
    });

    return clientPrompt || globalPrompt || defaultPrompt;
  } catch (error) {
    console.error("Failed to load custom prompt, falling back to default:", error);
    return defaultPrompt;
  }
}
