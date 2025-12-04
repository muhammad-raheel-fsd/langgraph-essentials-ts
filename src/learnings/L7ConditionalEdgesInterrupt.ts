import {
  Command,
  END,
  interrupt,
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
function nodeA(state: State): Command {
  console.log("Node A processing");
  console.log("Current State", JSON.stringify(state));
  const select = state.nlist.at(-1);
  let nextNode: string;

  if (select === "b") nextNode = "b";
  else if (select === "c") nextNode = "c";
  else if (select === "q") nextNode = END;
  else {
    const userInterrupt = interrupt({
      message: `Unexpected Input ${select} continue?`,
    });

    console.log("Interrupting with message:", userInterrupt);

    if (userInterrupt === "continue") nextNode = "b";
    else {
      nextNode = END;
      return new Command({
        update: { nlist: [select] },
        goto: nextNode,
      });
    }
  }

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

const memory = new MemorySaver();

export const graph = new StateGraph(StateDefinition)
  .addNode("a", nodeA, { ends: ["b", "c"] })
  .addNode("b", nodeB)
  .addNode("c", nodeC)
  .addEdge(START, "a")
  .addEdge("b", END)
  .addEdge("c", END)
  .compile({ checkpointer: memory });

function hasInterrupt(result: any) {
  return result && result.__interrupt__ && Array.isArray(result.__interrupt__);
}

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

      let result = await graph.invoke(initialState, config);

      if (hasInterrupt(result)) {
        console.log("Graph execution interrupted with messages:", result);

        const interruptMessage = result.__interrupt__.at(-1)?.value?.message;
        const humanResponse = await getUserInput(`\n${interruptMessage}`);
        result = await graph.invoke(
          new Command({ resume: humanResponse }),
          config
        );
      }

      console.log("Final State", JSON.stringify(result));

      if (result.nlist.at(-1) === "q") {
        console.log("Quitting current thread...");
        break;
      }
    }
  }
}
