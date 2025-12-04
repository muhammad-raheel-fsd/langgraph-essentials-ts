import * as fs from "fs";
import * as path from "path";
import type { CompiledGraph } from "@langchain/langgraph";

const GRAPHS_DIR = path.join(process.cwd(), "src", "graphs");

/**
 * Draws a LangGraph and saves it as PNG with the executing file's name
 * @param graph - The compiled LangGraph
 * @param callerPath - Pass `import.meta.url` from the calling file
 */
export async function drawGraph(
  graph: CompiledGraph<any, any>,
  callerPath: string
): Promise<void> {
  // Ensure graphs directory exists
  if (!fs.existsSync(GRAPHS_DIR)) {
    fs.mkdirSync(GRAPHS_DIR, { recursive: true });
  }

  // Extract filename without extension from caller path
  const filename = path.basename(callerPath.replace("file://", ""), ".ts");
  const outputPath = path.join(GRAPHS_DIR, `${filename}.png`);

  // Print Mermaid diagram
  console.log("\n--- Graph Visualization (Mermaid) ---\n");
  const graphViz = graph.getGraph();
  console.log(graphViz.drawMermaid());

  // Save as PNG
  console.log("\n--- Saving graph as PNG... ---\n");
  const pngBlob = await graphViz.drawMermaidPng();
  const pngBuffer = Buffer.from(await pngBlob.arrayBuffer());
  fs.writeFileSync(outputPath, pngBuffer);
  console.log(`Graph saved to ${outputPath}`);
}
