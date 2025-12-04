import { END, START, StateGraph } from "@langchain/langgraph";
import { registry } from "@langchain/langgraph/zod";
import z from "zod";
import { drawGraph } from "../utils/drawGraph";

// Define the structure of the state using zod
const StateDefinition = z.object({
  nlist: z.array(z.string()).register(registry, {
    reducer: {
      fn: (current, incoming) => {
        console.log(
          "Running reducer for nlist, current:",
          current,
          "incoming:",
          incoming
        );
        return current.concat(incoming);
      },
    },
    default: () => [],
  }),
});

// Infer the TypeScript type from the zod schema
const State = z.infer<typeof StateDefinition>;

// Create Nodes
function nodeA(state: State): Partial<State> {
  console.log("Node A processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["Node A was here"],
  };
}

function nodeB(state: State): Partial<State> {
  console.log("Node B processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["Node B was here"],
  };
}

// Build a graph

export const graph = new StateGraph(StateDefinition)
  .addNode("a", nodeA)
  .addNode("b", nodeB)
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("b", END)
  .compile();

if (import.meta.url === `file://${process.argv[1]}`) {
  await drawGraph(graph, import.meta.url);

  console.log("\n--- Executing graph... ---\n");

  const initialState = { nlist: [] };
  console.log("Initial State", JSON.stringify(initialState));
  const result = await graph.invoke(initialState);
  console.log("Final State", JSON.stringify(result));
}
