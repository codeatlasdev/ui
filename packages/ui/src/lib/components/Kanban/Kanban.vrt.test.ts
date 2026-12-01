import { matrixVrt } from "../../../../tests/vrt";
import Matrix from "./KanbanQuietMatrix.test.svelte";

// #1042: the quiet board at 1200px (a desktop board) and at 390px (the phone tab layout), light and dark.
matrixVrt("KanbanQuiet", Matrix, { width: "1200px" });
matrixVrt("KanbanQuietPhone", Matrix, { width: "390px" });
matrixVrt("KanbanQuietCompact", Matrix, { width: "1200px", density: "compact" });
