// Your "Context" tab should look like this
const modifier = (text) => {
  [text, stop] = AID.context(text, stop);
  return { text, stop };
};
modifier(text);
