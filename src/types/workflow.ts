// --- Workflow Enums ---

export type WorkflowStatus = "draft" | "active" | "inactive" | "archived";

export type WorkflowTriggerType =
  | "manual"
  | "scheduled"
  | "eventBased"
  | "apiCall"
  | "messageReceived"
  | "queryReceived";

export type WorkflowStepType =
  | "promptExecution"
  | "dataTransformation"
  | "conditional"
  | "loop"
  | "parallel"
  | "apiCall"
  | "delay"
  | "aggregation"
  | "nodeSelection"
  | "extensionAction";

// --- Workflow Responses ---

export interface WorkflowResponse {
  id: string;
  name: string;
  description: string;
  version: string;
  status: WorkflowStatus;
  triggerType: WorkflowTriggerType;
  isEnabled: boolean;
  access: string;
  stepCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkflowListResponse {
  workflows: WorkflowResponse[];
  total: number;
}

export interface WorkflowStepResponse {
  id: string;
  name: string;
  description: string;
  stepType: WorkflowStepType;
  order: number;
  promptID?: string;
  aiModelID?: string;
  nodeID?: string;
  maxRetries: number;
  continueOnError: boolean;
  dependsOn?: string[];
  configuration?: Record<string, unknown>;
  canvasPosition?: { x: number; y: number };
  condition?: string;
  inputMapping?: Record<string, unknown>;
  outputMapping?: Record<string, unknown>;
  timeoutSeconds?: number;
  createdAt?: string;
}

// --- Workflow Requests ---

export interface CreateWorkflowRequest {
  name: string;
  description?: string;
  version?: string;
  triggerType?: WorkflowTriggerType;
  access?: string;
}

export interface UpdateWorkflowRequest {
  name?: string;
  description?: string;
  version?: string;
  status?: WorkflowStatus;
  triggerType?: WorkflowTriggerType;
  isEnabled?: boolean;
  access?: string;
}

export interface CreateStepRequest {
  name: string;
  description?: string;
  stepType: WorkflowStepType;
  order: number;
  configuration?: Record<string, unknown>;
  canvasPosition?: { x: number; y: number };
  condition?: string;
  inputMapping?: Record<string, unknown>;
  outputMapping?: Record<string, unknown>;
  promptID?: string;
  aiModelID?: string;
  nodeID?: string;
  timeoutSeconds?: number;
  maxRetries?: number;
  continueOnError?: boolean;
  dependsOn?: string[];
}

export interface UpdateStepRequest {
  name?: string;
  description?: string;
  stepType?: WorkflowStepType;
  order?: number;
  configuration?: Record<string, unknown>;
  canvasPosition?: { x: number; y: number };
  condition?: string;
  inputMapping?: Record<string, unknown>;
  outputMapping?: Record<string, unknown>;
  promptID?: string;
  aiModelID?: string;
  nodeID?: string;
  timeoutSeconds?: number;
  maxRetries?: number;
  continueOnError?: boolean;
  dependsOn?: string[];
}
