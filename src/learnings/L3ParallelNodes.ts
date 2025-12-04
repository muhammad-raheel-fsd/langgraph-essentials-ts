import { END, START, StateGraph } from "@langchain/langgraph";
import { registry } from "@langchain/langgraph/zod";
import z from "zod";
import { drawGraph } from "../utils/drawGraph.js";

const StateDefinition = z.object({
  nlist: z.array(z.string()).register(registry, {
    reducer: {
      fn: (current, incoming) => current.concat(incoming),
    },
    default: () => [],
  }),
});

const State = z.infer<typeof StateDefinition>;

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

function nodeC(state: State): Partial<State> {
  console.log("Node C processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["Node C was here"],
  };
}

function nodeBB(state: State): Partial<State> {
  console.log("Node BB processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["Node BB was here"],
  };
}
function nodeCC(state: State): Partial<State> {
  console.log("Node CC processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["Node CC was here"],
  };
}

function nodeD(state: State): Partial<State> {
  console.log("Node D processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["Node D was here"],
  };
}

export const graph = new StateGraph(StateDefinition)
  .addNode("a", nodeA)
  .addNode("b", nodeB)
  .addNode("c", nodeC)
  .addNode("bb", nodeBB)
  .addNode("cc", nodeCC)
  .addNode("d", nodeD)
  .addEdge(START, "a")
  .addEdge("a", "b")
  .addEdge("a", "c")
  .addEdge("b", "bb")
  .addEdge("c", "cc")
  .addEdge("bb", "d")
  .addEdge("cc", "d")
  .addEdge("d", END)
  .compile();

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log("Executing graph...");
  await drawGraph(graph, import.meta.url);

  const initialState = { nlist: [] };
  console.log("Initial State", JSON.stringify(initialState));
  const result = await graph.invoke(initialState);
  console.log("Final State", JSON.stringify(result));
}
