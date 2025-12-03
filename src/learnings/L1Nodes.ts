import { END, START, StateGraph } from "@langchain/langgraph";
import z from "zod";

// Define the structure of the state using zod
const StateDefinition = z.object({
  nlist: z.array(z.string()),
});

// Infer the TypeScript type from the zod schema
type State = z.infer<typeof StateDefinition>;

// A simple node function that processes the state
function nodeA(state: State): State {
  console.log("Node A processing");
  console.log("Current State", JSON.stringify(state));
  return {
    ...state,
    nlist: [...state.nlist, "Node A was here"],
  };
}

// Build a graph
export const graph = new StateGraph(StateDefinition)
  .addNode("a", nodeA)
  .addEdge(START, "a")
  .addEdge("a", END)
  .compile();
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log("Executing graph...");

  const initialState: State = { nlist: [] };
  console.log("Initial State", JSON.stringify(initialState));
  const result = await graph.invoke(initialState);
  console.log("Final State", JSON.stringify(result));
}
