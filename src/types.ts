export type UserRole = 'admin' | 'user'; // Legacy enum, consider migrating to Role references if needed

export interface Role {
  id: string;
  name: string;
  description?: string;
  type: 'system' | 'client';
  permissions: string[];
  isSystemDefault?: boolean;
  clientId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export const SYSTEM_PERMISSIONS = [
  { id: 'system:manage', label: 'Full System Manage', group: 'System' },
  { id: 'clients:read', label: 'View Clients', group: 'Clients' },
  { id: 'clients:create', label: 'Create Clients', group: 'Clients' },
  { id: 'clients:update', label: 'Update Clients', group: 'Clients' },
  { id: 'clients:delete', label: 'Delete Clients', group: 'Clients' },
  { id: 'system_roles:manage', label: 'Manage System Roles', group: 'Roles' },
];

export const CLIENT_PERMISSIONS = [
  // Questions
  { id: 'questions:read', label: 'View Questions', group: 'Questions' },
  { id: 'questions:create', label: 'Create Questions', group: 'Questions' },
  { id: 'questions:update', label: 'Update Questions', group: 'Questions' },
  { id: 'questions:delete', label: 'Delete Questions', group: 'Questions' },
  
  // Tests
  { id: 'tests:read', label: 'View Tests', group: 'Tests' },
  { id: 'tests:create', label: 'Create Tests', group: 'Tests' },
  { id: 'tests:update', label: 'Update Tests', group: 'Tests' },
  { id: 'tests:delete', label: 'Delete Tests', group: 'Tests' },
  { id: 'blueprints:manage', label: 'Manage Blueprints', group: 'Tests' },

  // Library
  { id: 'categories:manage', label: 'Manage Categories', group: 'Library' },
  { id: 'tags:manage', label: 'Manage Tags', group: 'Library' },
  { id: 'levels:manage', label: 'Manage Levels', group: 'Library' },
  { id: 'skills:manage', label: 'Manage Skills', group: 'Library' },
  
  // Users
  { id: 'users:read', label: 'View Users', group: 'Users & Roles' },
  { id: 'users:manage', label: 'Manage Users', group: 'Users & Roles' },
  { id: 'roles:manage', label: 'Manage Client Roles', group: 'Users & Roles' },
  
  // Tools
  { id: 'smart_content:manage', label: 'Manage Smart Content', group: 'Tools' },
  { id: 'activity:view', label: 'View Login Activity', group: 'Tools' },
  
  // Analytics
  { id: 'reports:view', label: 'View Reports', group: 'Analytics' },
];

export interface Client {
  id: string;
  name: string;
  description?: string;
  isPublic?: boolean;
  createdAt: any;
  updatedAt: any;
  status: 'active' | 'inactive';
}

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole; // built-in
  customRoleIds?: string[]; // assigned custom roles
  clientId?: string;
  lastLogin?: any;
  loginHistory?: any[];
  updatedAt?: any;
}

export enum QuestionType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  FILL_BLANK = 'FILL_BLANK',
  ORDERING = 'ORDERING',
  MATCHING = 'MATCHING'
}

export interface QuestionContent {
  text?: string;
  imageUrl?: string;
}

export interface QuestionOption extends QuestionContent {
  id: string;
  isPinned?: boolean;
}

export interface QuestionLevel {
  id: string;
  name: string;
  value: string;
  zOrder?: number;
  description?: string;
  clientId?: string;
  createdAt?: any;
}

export interface QuestionCategory {
  id: string;
  name: string;
  parentId?: string | null;
  description?: string;
  clientId?: string;
  icon?: string;
  color?: string;
  createdAt?: any;
}

export interface QuestionSkill {
  id: string;
  name: string;
  parentId?: string | null;
  description?: string;
  clientId?: string;
  createdAt?: any;
}

export interface QuestionTag {
  id: string;
  name: string;
  color?: string;
  createdBy?: string;
  clientId?: string;
  createdAt?: any;
}

export interface Question {
  id: string;
  type: QuestionType;
  content: QuestionContent;
  options?: QuestionOption[]; // For choice types
  correctAnswer: any; // index (number), indices (number[]), boolean, or string
  explanation?: string;
  categoryId?: string | null;
  tags?: string[];
  skills?: string[];
  levelId?: string | null;
  clientId?: string;
  randomizeOptions?: boolean;
  points?: number;
  timeLimit?: number | null; // in seconds
  hints?: string[];
  maxAttempts?: number | null;
  status?: 'draft' | 'published';
  createdAt?: any;
}

export interface Test {
  id: string;
  title: string;
  description?: string;
  categoryId?: string | null;
  startDate?: any; // e.g. Timestamp or ISO string
  endDate?: any;
  durationMinutes: number;
  timeLimitType?: 'per_question' | 'total';
  passingScore?: number; // percentage 0-100
  maxAttempts?: number | null;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  showResultsAfter?: 'immediately' | 'after_test' | 'manual';
  status?: 'draft' | 'published';
  testMode?: 'exam' | 'practice'; // 'practice' allowing instant feedback during test
  allowHints?: boolean; // configuration to show hints during test
  showExplanation?: boolean; // configuration to show explanation after answering/in results
  skills?: string[];
  questionIds: string[];
  clientId?: string;
  createdAt?: any;
}

export interface TestBlueprintRule {
  id: string; // unique ID for the rule inside the blueprint
  categoryId?: string | null;
  levelId?: string | null;
  skillId?: string | null;
  tagId?: string | null;
  quantity: number; // how many questions to pick matching this rule
}

export interface TestBlueprint {
  id: string;
  name: string;
  description?: string;
  rules: TestBlueprintRule[];
  clientId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface TestSession {
  id: string;
  userId: string; // If guest, could be a generated ID or guest email
  guestName?: string;
  guestEmail?: string;
  campaignId?: string;
  testId: string;
  testTitle: string;
  score: number;
  totalQuestions: number;
  answers: Record<string, any>; // questionId -> various answer formats
  completedAt: any;
}

export interface Campaign {
  id: string;
  name: string;
  testId?: string;
  testIds?: string[];
  accessCode: string;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  clientId?: string;
  createdAt: any;
  updatedAt: any;
}

export interface PromptTemplate {
  id: string;
  name: string;
  key: string;
  systemInstruction?: string;
  userPrompt: string;
  description?: string;
  clientId?: string;
  createdAt?: any;
  updatedAt?: any;
}
