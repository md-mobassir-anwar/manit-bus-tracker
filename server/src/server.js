import "dotenv/config";
import app from "./app.js";

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`MANIT Bus Tracker server listening on http://localhost:${port}`);
});
