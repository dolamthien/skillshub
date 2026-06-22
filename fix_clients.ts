import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, updateDoc } from "firebase/firestore";
import fs from "fs";

const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
const app = initializeApp(config);
const db = getFirestore(app);

async function fix() {
  const snap = await getDocs(collection(db, "clients"));
  for (const d of snap.docs) {
    const data = d.data();
    if (data.name === "GLOBLAL") {
      console.log("Found GLOBLAL, updating...");
      await updateDoc(doc(db, "clients", d.id), { name: "GLOBAL" });
    }
  }
  console.log("Done");
}

fix();
