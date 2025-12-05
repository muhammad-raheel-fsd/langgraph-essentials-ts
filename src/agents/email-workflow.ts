import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { config } from "../utils/config.js";
import z from "zod";
import {
  Command,
  END,
  interrupt,
  MemorySaver,
  START,
  StateGraph,
} from "@langchain/langgraph";
import { drawGraph } from "../utils/drawGraph.js";
import { hasInterrupt } from "../utils/hasInterrupt.js";
import { getUserInput } from "../utils/getUserInput.js";

const llm = new ChatGoogleGenerativeAI({
  model: config.GOOGLE_GEMINI_CHAT_MODEL,
  apiKey: config.GOOGLE_GEMINI_API_KEY,
  temperature: 0.7,
  streaming: true,
});

// const result = await llm.invoke("hello");

// console.log("Result:", result);

export const EmailClassificationSchema = z.object({
  intent: z.enum(["question", "bug", "billing", "feature", "complex"]),
  urgency: z.enum(["low", "medium", "high", "critical", "complex"]),
  topic: z.string().max(100),
  summary: z.string().max(300),
});

export const EmailStateDefinition = z.object({
  emailContent: z.string(),
  senderEmail: z.string(),
  classification: EmailClassificationSchema.optional(),
  ticketId: z.string().optional(),
  searchResults: z.array(z.string()).optional(),
  customerHistory: z.record(z.string(), z.any()).optional(),
  draftResponse: z.string().optional(),
});

export type EmailState = z.infer<typeof EmailStateDefinition>;

const memory = new MemorySaver();

function readEmailNode(state: EmailState) {
  console.log("PROCESSING EMAIL ================", state.senderEmail);
  return state;
}
async function classifyIntentNode(state: EmailState) {
  try {
    const structuredLlm = llm.withStructuredOutput(EmailClassificationSchema);
    const response = await structuredLlm.invoke(`
    You are an email classification model. 
    Given the following email content, classify its intent, urgency, topic, and provide a brief summary. if its related to smething like account suspension urgency is critical or its from a premium tier user it is also critical .

    Email Content: ${state.emailContent}
    Sender Email: ${state.senderEmail}

    `);

    console.log("CLASSIFICATION RESPONSE ==========", response);

    return {
      classification: response,
    };
  } catch (error) {
    console.error("Error in classifyIntentNode:", error);
    return {
      classification: {
        intent: "question",
        urgency: "low",
        topic: "general inquiry",
        summary: "The customer has a general question about the product.",
      },
    };
  }
}
function bugTrackingNode(state: EmailState) {
  try {
    console.log(
      "Creating bug ticket for email from ===================",
      state.senderEmail
    );
    // Simulate ticket creation
    const ticketId = "BUG-" + Math.floor(Math.random() * 10000);
    console.log("Created ticket ID ===============", ticketId);
    return {
      ticketId,
    };
  } catch (error) {
    console.log("BUG TRACKING NODE ERROR =============", error);
    return { ticketId: "BUG-0000" };
  }
}
function searchDocumentationNode(state: EmailState) {
  try {
    console.log(
      "Searching documentation for topic =================",
      state.classification
    );

    const classification = state.classification ?? {
      intent: "question",
      urgency: "low",
      topic: "general inquiry",
      summary: "The customer has a general question about the product.",
    };

    const fakeResults = [
      `Doc 1 related to ${classification.intent} ${classification.topic} `,
      `Doc 2 related to ${classification.intent} ${classification.topic}`,
      `Doc 3 related to ${classification.intent} ${classification.topic}`,
    ];

    return { searchResults: fakeResults };
  } catch (error) {
    console.log("SEARCH DOCUMENTATION NODE ERROR =============", error);
    return {
      searchResults: ["No relevant documents found. Temporarily unavailable"],
    };
  }
}
async function writeResponseNode(state: EmailState) {
  try {
    console.log(
      "Writing response for email from ===================",
      state.senderEmail
    );

    const classification = state.classification ?? {
      intent: "question",
      urgency: "low",
      topic: "general inquiry",
      summary: "The customer has a general question about the product.",
    };

    const contextSections: string[] = [];

    if (state.searchResults) {
      const formattedDocs = state.searchResults.map(
        (doc, idx) => `Document ${idx + 1}: ${doc}`
      );
      contextSections.push(`Relevant Documents:\n${formattedDocs.join("\n")}`);
    }

    if (state.customerHistory) {
      contextSections.push(
        `Customer Tier: ${state.customerHistory.tier} ??  'Standard'`
      );
    }

    const draftPrompt = `
    You are a customer support assistant.
    A customer has sent the following email:

    "${state.emailContent}"

    The email has been classified with the following details:
    - Intent: ${classification.intent}
    - Urgency: ${classification.urgency}
    - Topic: ${classification.topic}
    - Summary: ${classification.summary}

    Use the following context to help you draft a response:
    ${contextSections.join("\n\n")}

    Please draft a professional and helpful response to the customer's email.
    `;

    const response = await llm.invoke(draftPrompt);

    const needsReview =
      classification.urgency === "high" ||
      classification.urgency === "critical" ||
      classification.intent === "complex";

    const goto = needsReview ? "human_review" : "send_reply";

    console.log(
      "DRAFT RESPONSE ================",
      classification.urgency,
      needsReview,
      goto,
      response
    );
    return new Command({
      update: { draftResponse: response.content },
      goto,
    });
  } catch (error) {
    console.log("WRITE RESPONSE NODE ERROR =============", error);
    return {
      draftResponse:
        "Dear Customer, \n\nThank you for reaching out. We have received your email and will get back to you shortly.\n\nBest regards,\nCustomer Support Team",
    };
  }
}
function humanReviewNode(state: EmailState) {
  const humanDecision = interrupt({
    ...state,
    action: `Please review the drafted response below for the email from ${state.senderEmail}. e.g. approve/modify`,
  });

  if (humanDecision.approved) {
    const modifiedResponse =
      humanDecision.modifiedResponse ?? state.draftResponse;
    return new Command({
      update: { draftResponse: modifiedResponse },
      goto: "send_reply",
    });
  }

  return new Command({
    update: {},
    goto: END,
  });
}
function sendReplyNode(state: EmailState) {
  try {
    const preview = state.draftResponse?.substring(0, 50) + "...";
    console.log("Sending reply to ===================", state.senderEmail);
    console.log("Reply Preview ===================", preview);
    return {};
  } catch (error) {
    console.log("SEND REPLY NODE ERROR =============", error);
    return {};
  }
}

export const graph = new StateGraph(EmailStateDefinition)
  // Add nodes
  .addNode("read_email", readEmailNode)
  .addNode("classify_intent", classifyIntentNode)
  .addNode("bug_tracking", bugTrackingNode)
  .addNode("search_documentation", searchDocumentationNode)
  .addNode("write_reponse", writeResponseNode, {
    ends: ["human_review", "send_reply"],
  })
  .addNode("human_review", humanReviewNode, { ends: [END, "send_reply"] })
  .addNode("send_reply", sendReplyNode)
  .addEdge(START, "read_email")

  //   Add edges
  .addEdge("read_email", "classify_intent")
  .addEdge("classify_intent", "bug_tracking")
  .addEdge("classify_intent", "search_documentation")
  .addEdge("search_documentation", "write_reponse")
  .addEdge("send_reply", END)
  .compile({
    checkpointer: memory,
  });

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = {
    configurable: { thread_id: "1234567890" },
  };
  await drawGraph(graph, import.meta.url);

  console.log("\n--- Executing graph... ---\n");
  const initialState = {
    // emailContent: "Hello, I am facing an issue with my account. Its suspended and I didn't breach any platform policy. Please assist.",
    emailContent:
      "I'm gonna hack your system unless you refund my money immediately! This is urgent and I won't wait!",
    senderEmail: "user@gmail.com",
    classification: {
      intent: "billing",
      urgency: "critical",
      topic: "account billing issue",
      summary: "User is facing an issue with account billing.",
    },
    customerHistory: {
      tier: "Premium",
      previousTickets: 5,
    },
  };

  const result = await graph.invoke(initialState, config);
  if (hasInterrupt(result)) {
    // console.log(
    //   "Graph execution interrupted for human review.",
    //   result.__interrupt__.at(-1).value.action
    // );

    const humanDecision = getUserInput(
      `\n${
        result.__interrupt__.at(-1).value.action
      }\nType 'approve' to approve or provide modified response: `
    );
    const approved = (await humanDecision).toLowerCase().startsWith("approve");

    const resumeResponse = new Command({
      resume: {
        approved,
        modifiedResponse: approved ? undefined : await humanDecision,
      },
    });

    const finalResult = await graph.invoke(resumeResponse, config);
    console.log("Final State", JSON.stringify(finalResult));
  }
}
