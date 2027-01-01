// ============================================================================================
//  WHAT THE PEOPLE AT THE DOCK SAY
//
//  Each line is [face, "what they say"]. Up to about 250 characters fits in the box.
//  If a face should change on the way: [face, "first part", face, "second part"], and so on.
//
//  1 to 4: the pair talking to each other, in order. Odd is the first person, even the second.
//          A conversation can be shorter: take a line out and it ends earlier.
//  5 and 6: what each of them says to you once they're done. 5 is the first person, 6 is the second.
//  7:       what the second person says if you ask again. After that they start over at 6.
//  8 to 10: only by the ferry, once the pair has been heard: 8 and 9 are the short version of it, 10 is the captain turning to you.
//           After that he goes straight to 10, so he has no 5.
//  The people walking around, from 461 on, only have something to say when you press E.
//  To underline a word, put _ on both sides of it: "_like_ this". The _ never shows.
//  Keep the double quotes around a line. Inside it, use ' and never ".
//
//  The faces, for anybody: proud, caught, shrug, doubtful, hush, thrilled, determined, tired,
//  unimpressed, fuming, haunted, fedup, smug, sly, outraged, blank, puzzled, stubborn, patient, strain
// ============================================================================================

// The names in the dialogue box: first person, second person
const PORT_NAMES = {
  401: ["Captain", "Tourist"],
  411: ["Fisherman", "Friend"],
  421: ["Sweeper", "Neighbor"],
  431: ["Jeff", "Jake"],
  441: ["Gatekeeper", "Traveler"],
  // the people walking around: one name each
  461: ["Dock worker"],
  462: ["Porter"],
  464: ["Pot carrier"],
  466: ["Sack carrier"],
  467: ["Delivery man"],
  468: ["Shopper"],
  469: ["Customer"],
  470: ["Old man"],
  471: ["Kid"],
  472: ["Other kid"],
  473: ["Gossip"],
  474: ["Listener"],
  475: ["Old-timer"],
  476: ["Lost man"],
};

const PORT_LINES = {

  // A. By the ferry with 3 of its 8 planks missing
  401: ["proud", "The ferry is completely fine. I don't know what you're talking about, but that giant crack is just styling."],      // captain
  402: ["doubtful", "Not that, those missing planks. Aren't there supposed to be a few there?"],      // tourist
  403: ["caught", "Well, a few missing planks, 2 guys fall into the ocean, who cares?", "shrug", "No one even liked them."],      // captain
  406: ["hush", "Shh, I saw it myself. It's almost gone already."],      // tourist, to you
  408: ["stubborn", "I'm telling you, it's broken."],      // tourist, when you come back to the captain
  409: ["proud", "The boat is completely okay, but it could use some upgrades."],      // captain
  410: ["caught", "Do you mind making some improvements on a totally functional ferry?"],      // captain, to you

  // B. At the edge of the water
  411: ["thrilled", "Today is the day! I will catch a fish this big! And I'll tell everyone!"],      // fisherman
  412: ["unimpressed", "So how many have you caught already?"],      // friend
  413: ["proud", "None, but they were all magnificent efforts!"],      // fisherman
  414: ["tired", "Not this again..."],      // friend
  415: ["determined", "I will definitely catch them today!"],      // fisherman, to you
  416: ["tired", "Don't listen to him! He's always like this."],      // friend, to you

  // C. In front of a house
  421: ["fuming", "Ugh, there's always a mess over here."],      // sweeper
  422: ["unimpressed", "It looks clean to me."],      // neighbor
  423: ["haunted", "It was terrible, remember? A few months ago, when..."],      // sweeper, cut off by the next line
  424: ["fedup", "Can you stop telling that story?"],      // neighbor
  425: ["fuming", "Someone was tearing paper and scattering them everywhere. He looked a bit like you, but more annoying."],      // sweeper, to you
  426: ["tired", "He's been ranting every day, even though all the paper is cleaned up already."],      // neighbor, to you

  // D. Behind the two market stalls: Jeff, then Jake. Their names are on their boards
  431: ["smug", "My stall is better! The products are far superior to your ripoffs."],      // Jeff
  432: ["outraged", "We sell the exact same thing!"],      // Jake
  433: ["smug", "Well, mine has my name on the shop, so it's better."],      // Jeff
  434: ["determined", "I'm putting my name too!"],      // Jake, and up goes his board
  435: ["sly", "His goods are terrible."],      // Jeff, to you
  436: ["sly", "His goods are terrible."],      // Jake, to you

  // E. At the closed gate
  441: ["blank", "Sorry, the gate is closed."],      // gatekeeper
  442: ["puzzled", "But why?"],      // traveler
  443: ["blank", "I don't know, don't ask me."],      // gatekeeper
  444: ["stubborn", "I'll just stay here."],      // traveler
  445: ["blank", "It's closed for now."],      // gatekeeper, to you
  446: ["patient", "I'm waiting very patiently."],      // traveler, to you
  447: ["strain", "_VERY_ patiently."],      // traveler, if you ask again

  // Your own thoughts, when you try something that only works back on the island (no face)
  451: "The starfish wouldn't like it here.",      // throwing the starfish back
  452: "The coconut wouldn't reach the island from here.",      // playing the practical joke on Puff

  // The people walking around
  461: ["stubborn", "I'm unloading these mysterious crates, let me focus."],      // carries crates from the quay into a house
  462: ["determined", "*huff* These goods aren't heavy at all! Bring it on!", "strain", "Oof."],      // the big one with the big crate. He strains until you press
  463: ["proud", "That was nothing!"],      // and then
  464: ["patient", "These pots are for Jeff, Jake, and their shops!"],      // brings pots to both stalls
  465: "So that's why they're selling the same thing.",      // your own thought, right after 464, once you've heard Jeff and Jake
  466: ["determined", "I won't stop! Another haul!"],      // keeps marching while you talk
  467: ["fedup", "Dang, the gate is closed. I can't deliver this."],      // at the gate with a sack
  468: ["doubtful", "Hmm, this one seems to offer exquisite craftsmanship...", "thrilled", "but oh, I see this one compensates in marketing arrangement!", "puzzled", "There seems to be more ease in purchasing, but this one has more styling..."],      // between the two stalls
  469: ["fuming", "I'm only here since Jeff is terrible."],      // at Jake's stall
  470: ["blank", "Just looking."],      // old man
  471: ["thrilled", "I'm winning the race!"],      // the first child. Whichever of the two you ask, you hear both
  472: ["puzzled", "What race?"],      // the one running right behind
  473: ["hush", "Shh, I'm in the middle of these rumors!", "sly", "Anyways, I heard that -"],      // cut off by the next line
  474: ["unimpressed", "It's not even interesting."],      // her friend
  475: ["proud", "Ah, I remember back in my day, that ferry was lookin' like new. Cause it was new.", "fuming", "And now these young whippersnappers broke it,", "tired", "oh, I remember..."],      // old bald man near the ferry
  476: ["haunted", "Oh no, how do I exit?"],      // goes everywhere, except out
};
