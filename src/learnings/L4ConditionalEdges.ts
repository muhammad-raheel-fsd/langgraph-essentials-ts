import { Command, END, START, StateGraph } from "@langchain/langgraph";
import { registry } from "@langchain/langgraph/zod";
import z from "zod";
import { drawGraph } from "../utils/drawGraph";
import { getUserInput } from "../utils/getUserInput.js";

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
function nodeA(state: State): Command {
  console.log("Node A processing");
  console.log("Current State", JSON.stringify(state));
  const select = state.nlist.at(-1);
  let nextNode: string;

  if (select === "B") nextNode = "b";
  else if (select === "C") nextNode = "c";
  else if (select === "q") nextNode = "b";
  else nextNode = END;

  return new Command({
    update: { nlist: [select] },
    goto: nextNode,
  });
}

function nodeB(state: State): Partial<State> {
  console.log("Node B processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["B"],
  };
}

function nodeC(state: State): Partial<State> {
  console.log("Node B processing");
  console.log("Current State", JSON.stringify(state));
  return {
    nlist: ["C"],
  };
}

// Build a graph

export const graph = new StateGraph(StateDefinition)
  .addNode("a", nodeA, { ends: ["b", "c"] })
  .addNode("b", nodeB)
  .addNode("c", nodeC)
  .addEdge(START, "a")
  .addEdge("b", END)
  .addEdge("c", END)
  .compile();

if (import.meta.url === `file://${process.argv[1]}`) {
  await drawGraph(graph, import.meta.url);

  console.log("\n--- Executing graph... ---\n");

  //   console.log("Initial State", JSON.stringify(initialState));

  const userInput = await getUserInput("b, c, or q to quit: ");
  const initialState = { nlist: [userInput] };

  const result = await graph.invoke(initialState);
  console.log("Final State", JSON.stringify(result));
}
