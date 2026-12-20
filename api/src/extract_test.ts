// Test the extraction function
function extractFinalResponse(content: string): string {
  if (!content) return '';
  
  // ChatAI model uses ``` marker to end reasoning
  // Pattern: ...reasoning...\n```\n\nactual response
  // Look for ``` followed by newline and then content
  
  // First, try the exact pattern with markdown code fences
  if (content.includes('```')) {
    const parts = content.split('```');
    if (parts.length > 1) {
      // Get everything after the last ```
      let result = parts.slice(1).join('```').trim();
      // Remove any leading ``` if present
      result = result.replace(/^```\w*\n?/g, '').trim();
      return result;
    }
  }
  
  // Also check for just ``` (without code fence)
  if (content.includes('```')) {
    const parts = content.split('```');
    if (parts.length > 1) {
      return parts[1].trim();
    }
  }
  
  // Fallback: look for the final answer pattern
  const finalAnswerMatch = content.match(/Let's produce final answer\.?\s*\n?\s*(.+)/s);
  if (finalAnswerMatch) {
    return finalAnswerMatch[1].trim();
  }
  
  return content.trim();
}

const testContent = `Some reasoning here...

Thus final answer.

I'm Mr Singano. Nice to meet you.

`;

console.log('Input length:', testContent.length);
console.log('Has marker:', testContent.includes('```'));
console.log('Output:', extractFinalResponse(testContent));
