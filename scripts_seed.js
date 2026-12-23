// Creates the test account: testplayer / test1234
try { require("./lib/auth").register("testplayer", "test1234"); console.log("Created testplayer / test1234"); }
catch (e) { console.log(e.message); }
