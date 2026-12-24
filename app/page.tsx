import { countyCount, ready } from "@/lib/store";
import { Mailbox } from "./mailbox";

// The server knows whether this computer holds the roll, so the public page never draws the address box, not even for a moment.
export default function Page() { return <Mailbox hasRoll={ready()} missing={countyCount().byYear["2025"]} />; }
