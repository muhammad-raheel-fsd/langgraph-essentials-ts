# LangGraph Fundamentals (TypeScript)

A hands-on learning project exploring LangGraph concepts in TypeScript. This repository demonstrates progressive concepts from basic graph nodes to complex workflows with human-in-the-loop patterns.

## Tech Stack

- **Runtime**: Node.js with TypeScript
- **LangGraph**: `@langchain/langgraph` for graph-based workflows
- **LLM**: Google Gemini via `@langchain/google-genai`
- **Schema Validation**: Zod for type-safe state definitions
- **Package Manager**: pnpm

## Concepts Covered

### 1. Basic Nodes (`L1Nodes.ts`)
- Creating a `StateGraph` with Zod schema
- Defining state with `z.object()`
- Adding nodes with `addNode()`
- Connecting nodes with `addEdge()`
- Using `START` and `END` constants
- Compiling and invoking graphs

### 2. Reducers (`L2NodesWithReducer.ts`)
- Using `registry` from `@langchain/langgraph/zod`
- Registering reducers with `.register(registry, { reducer: { fn } })`
- Setting default values for state properties
- Returning `Partial<State>` from nodes (instead of full state)
- Understanding how reducers merge state updates

### 3. Parallel Nodes (`L3ParallelNodes.ts`)
- Fan-out patterns (one node connecting to multiple nodes)
- Fan-in patterns (multiple nodes converging to one)
- Parallel execution with reducers handling state merging
- Building complex graph topologies

### 4. Conditional Edges with Command (`L4ConditionalEdges.ts`)
- Using `Command` class for dynamic routing
- Returning `Command` from nodes with `update` and `goto`
- Specifying allowed destinations with `{ ends: [...] }`
- Dynamic graph navigation based on state

### 5. Conditional Edges with Routing Function (`L5ConditionalEdgesWithRoute.ts`)
- Using `addConditionalEdges()` method
- Creating routing functions that return next node names
- Separating routing logic from node logic
- Alternative to Command-based routing

### 6. Memory and Threads (`L6ConditionalEdgesAndMemory.ts`)
- Using `MemorySaver` checkpointer
- Compiling graphs with `{ checkpointer: memory }`
- Thread-based state persistence with `thread_id`
- Maintaining conversation context across invocations

### 7. Interrupts (`L7ConditionalEdgesInterrupt.ts`)
- Using `interrupt()` for human-in-the-loop patterns
- Handling interrupt results with `__interrupt__` property
- Resuming execution with `Command({ resume: ... })`
- Building interactive workflows requiring user input

### 8. Email Workflow Agent (`email-workflow.ts`)
A complete real-world example combining all concepts:
- **Structured Output**: Using `llm.withStructuredOutput()` with Zod schemas
- **Multi-node Pipeline**: read_email -> classify_intent -> parallel (bug_tracking, search_documentation) -> write_response -> human_review -> send_reply
- **LLM Integration**: Google Gemini for classification and response generation
- **Human Review**: Interrupt-based approval workflow for high-urgency emails
- **Conditional Routing**: Dynamic paths based on email urgency and intent

## Project Structure

```
src/
├── agents/
│   └── email-workflow.ts    # Complete email processing workflow
├── learnings/
│   ├── L1Nodes.ts           # Basic graph nodes
│   ├── L2NodesWithReducer.ts # State reducers
│   ├── L3ParallelNodes.ts   # Parallel execution
│   ├── L4ConditionalEdges.ts # Command-based routing
│   ├── L5ConditionalEdgesWithRoute.ts # addConditionalEdges routing
│   ├── L6ConditionalEdgesAndMemory.ts # Memory/threads
│   └── L7ConditionalEdgesInterrupt.ts # Interrupts
└── utils/
    ├── config.ts            # Environment configuration
    ├── drawGraph.ts         # Graph visualization utility
    ├── getUserInput.ts      # CLI input helper
    └── hasInterrupt.ts      # Interrupt detection helper
```

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm

### Installation

```bash
pnpm install
```

### Environment Setup

Create a `.env` file with your Google Gemini API key:

```env
GOOGLE_GEMINI_API_KEY=your_api_key_here
GOOGLE_GEMINI_CHAT_MODEL=gemini-1.5-flash
```

### Running Examples

Run individual learning modules:

```bash
# Basic nodes
pnpm tsx src/learnings/L1Nodes.ts

# Reducers
pnpm tsx src/learnings/L2NodesWithReducer.ts

# Parallel execution
pnpm tsx src/learnings/L3ParallelNodes.ts

# Conditional edges (Command)
pnpm tsx src/learnings/L4ConditionalEdges.ts

# Conditional edges (routing function)
pnpm tsx src/learnings/L5ConditionalEdgesWithRoute\ copy.ts

# Memory and threads
pnpm tsx src/learnings/L6ConditionalEdgesAndMemory.ts

# Interrupts
pnpm tsx src/learnings/L7ConditionalEdgesInterrupt.ts

# Email workflow
pnpm tsx src/agents/email-workflow.ts
```

## Key Patterns

### State Definition with Zod

```typescript
const StateDefinition = z.object({
  items: z.array(z.string()).register(registry, {
    reducer: {
      fn: (current, incoming) => current.concat(incoming),
    },
    default: () => [],
  }),
});
```

### Command-based Routing

```typescript
function routerNode(state: State): Command {
  return new Command({
    update: { /* state updates */ },
    goto: determineNextNode(state),
  });
}
```

### Human-in-the-Loop with Interrupts

```typescript
function reviewNode(state: State) {
  const decision = interrupt({ action: "Please review" });

  if (decision.approved) {
    return new Command({ goto: "next_step" });
  }
  return new Command({ goto: END });
}
```

### Memory Persistence

```typescript
const memory = new MemorySaver();
const graph = new StateGraph(StateDefinition)
  .addNode(...)
  .compile({ checkpointer: memory });

// Invoke with thread_id
await graph.invoke(state, { configurable: { thread_id: "unique-id" } });
```

## Resources

- [LangGraph Documentation](https://langchain-ai.github.io/langgraphjs/)
- [LangChain JS](https://js.langchain.com/)
- [Zod Documentation](https://zod.dev/)
