// ============================================================================================
//  WHAT THE PEOPLE AT THE DOCK SAY
//
//  Write each line between the quotes after its number. Up to about 120 characters fits; a line
//  over 80 with more than one sentence is shown as two bubbles in a row.
//
//  1 to 4: the pair talking to each other, in order. Odd is the first person, even the second.
//          A conversation can be shorter: take a line out and it ends earlier.
//  5 and 6: what you get when you press E. 5 is the first person, 6 is the second.
//  7:       what the second person says if you press E again. After that they start over at 6.
//  Keep the double quotes around a line. Inside it, use ' and never ".
// ============================================================================================

// The names you see while someone is talking to you: first person, second person
const PORT_NAMES = {
  401: ["Captain", "Tourist"],
  411: ["Fisherman", "Friend"],
  421: ["Sweeper", "Neighbor"],
  431: ["Jeff", "Jake"],
  441: ["Gatekeeper", "Traveler"],
};

const PORT_LINES = {

  // A. By the ferry with 3 of its 8 planks missing
  401: "The ferry is completely fine. I don't know what you're talking about, but that giant crack is just styling.",      // ferry captain
  402: "Not that, those missing planks. Aren't there supposed to be a few there?",                                          // tourist
  403: "Well, a few missing planks, 2 guys fall into the ocean, who cares? They weren't popular anyways.",                  // ferry captain
  405: "Don't mind them, the boat is completely fine.",        // ferry captain, to you
  406: "Shh, I saw it myself. It's almost gone already.",      // tourist, to you

  // B. At the edge of the water
  411: "Today is the day! I will catch a fish this big! And I'll tell everyone!",      // fisherman
  412: "So how many have you caught already?",      // friend
  413: "None, but they were all magnificent efforts!",      // fisherman
  414: "Not this again...",      // friend
  415: "I will definitely catch them today!",      // fisherman, to you
  416: "Don't listen to him! He's always like this.",      // friend, to you

  // C. In front of a house
  421: "Ugh, there's always a mess over here.",      // sweeper
  422: "It looks clean to me.",      // neighbor
  423: "It was terrible, remember? A few months ago, when...",      // sweeper, cut off by the next line
  424: "Can you stop telling that story?",      // neighbor
  425: "Someone was tearing paper and scattering them everywhere. He looked a bit like you, but more annoying.",      // sweeper, to you
  426: "He's been ranting every day, even though all the paper is cleaned up already.",      // neighbor, to you

  // D. Behind the two market stalls: Jeff, then Jake. Their names are on their boards
  431: "My stall is better! The products are far superior to your ripoffs.",      // Jeff
  432: "We sell the exact same thing!",      // Jake
  433: "Well, mine has my name on the shop, so it's better.",      // Jeff
  434: "I'm putting my name too!",      // Jake, and up goes his board
  435: "His goods are terrible.",      // Jeff, to you
  436: "His goods are terrible.",      // Jake, to you

  // E. At the closed gate
  441: "Sorry, the gate is closed.",      // gatekeeper
  442: "But why?",      // traveler
  443: "I don't know, don't ask me.",      // gatekeeper
  444: "I'll just stay here.",      // traveler
  445: "It's closed for now.",      // gatekeeper, to you
  446: "I'm waiting very patiently.",      // traveler, to you
  447: "VERY patiently.",      // traveler, if you press E again

  // Your own thoughts, when you try something that only works back on the island
  451: "The starfish wouldn't like it here.",      // throwing the starfish back
  452: "The coconut wouldn't reach the island from here.",      // playing the practical joke on Puff
};
