import {
  Command,
  END,
  MemorySaver,
  START,
  StateGraph,
} from "@langchain/langgraph";
import { registry } from "@langchain/langgraph/zod";
import z from "zod";
import { drawGraph } from "../utils/drawGraph.js";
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
function nodeA(state: State): Partial<State> {
  console.log("Node A processing");
  console.log("Current State", JSON.stringify(state));
  const select = state.nlist.at(-1);
  return { nlist: [select] };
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

function routeFromA(state: State): string {
  const select = state.nlist.at(-1);
  if (select === "B") return "b";
  else if (select === "C") return "c";
  else if (select === "q") return END;
  else return END;
}

const memory = new MemorySaver();

// Build a graph
export const graph = new StateGraph(StateDefinition)
  .addNode("a", nodeA)
  .addNode("b", nodeB)
  .addNode("c", nodeC)
  .addEdge(START, "a")
  .addConditionalEdges("a", routeFromA)
  .addEdge("b", END)
  .addEdge("c", END)
  .compile({ checkpointer: memory });

if (import.meta.url === `file://${process.argv[1]}`) {
  await drawGraph(graph, import.meta.url);

  console.log("\n--- Executing graph... ---\n");

  //   console.log("Initial State", JSON.stringify(initialState));

  while (true) {
    const threadId = await getUserInput("Enter thread ID (or 'q' to quit): ");
    if (threadId.toLowerCase() === "q") {
      console.log("Exiting...");
      break;
    }

    const config = {
      configurable: { thread_id: threadId },
    };

    console.log("Starting new invocation with thread ID:", threadId);

    while (true) {
      const userInput = await getUserInput("b, c, or q to quit: ");
      const initialState = { nlist: [userInput] };

      const result = await graph.invoke(initialState, config);
      console.log("Final State", JSON.stringify(result));

      if (result.nlist.at(-1) === "q") {
        console.log("Quitting current thread...");
        break;
      }
    }
  }
}
