// University IT Support Simulation - El 3bd lellah t3b walahy
// The rules are the same as in Simulation.cpp 3ashan n3rf el denya mashya ezay bs 3ashan ba2et mesadya

function createSimulation(text) {
  var tokens = text.trim().split(/\s+/);
  var pos = 0;

  function nextToken() {
    var t = tokens[pos];
    pos++;
    return t;
  }
  function nextInt() {
    return parseInt(nextToken(), 10) || 0;
  }

  // locations: LID 1..L
  var L = nextInt();
  var locations = [null];
  for (var i = 1; i <= L; i++) {
    locations[i] = nextToken();
  }

  // problem configurations: code 1..K
  var K = nextInt();
  var configs = [null];
  for (var i = 1; i <= K; i++) {
    var cat = nextToken();
    var dur = nextInt();
    configs[i] = { category: cat, duration: dur };
  }

  // technicians: specialists first, then generals
  var stCount = nextInt();
  var gtCount = nextInt();
  var technicians = [];
  for (var id = 1; id <= stCount + gtCount; id++) {
    var type = id <= stCount ? "ST" : "GT";
    technicians.push({ tid: id, type: type, busyTime: 0, current: null });
  }

  // requests
  var R = nextInt();
  var requests = [];
  var nrIn = 0, srIn = 0, urIn = 0;
  for (var i = 0; i < R; i++) {
    var type = nextToken();
    var qt = nextInt();
    var rid = nextInt();
    var lid = nextInt();
    var pc = nextInt();
    var pr = 0;
    if (type == "UR") { pr = nextInt(); urIn++; }
    else if (type == "SR") { srIn++; }
    else { nrIn++; }
    requests.push({
      type: type, qt: qt, rid: rid, lid: lid, pc: pc, pr: pr,
      at: -1, st: -1, ft: -1, tid: -1, status: "Waiting"
    });
  }

  // cancellations
  var C = nextInt();
  var cancels = [];
  for (var i = 0; i < C; i++) {
    cancels.push({ ct: nextInt(), rid: nextInt() });
  }

  var sim = {
    locations: locations,
    configs: configs,
    technicians: technicians,
    requests: requests,
    cancels: cancels,
    waitingUR: [],
    waitingSR: [],
    waitingNR: [],
    completed: [],
    reqIndex: 0,
    canIndex: 0,
    now: 1,
    simTime: 1,
    finished: false,
    nrIn: nrIn, srIn: srIn, urIn: urIn,
    nrDone: 0, srDone: 0, urDone: 0,
    cancelCount: 0,
    sumWT: 0,
    sumRes: 0
  };

  function freeTechnician(type) {
    // technicians are stored in ID order, so the first free one
    // of this type is the one with the smallest ID
    for (var i = 0; i < technicians.length; i++) {
      var t = technicians[i];
      if (t.type == type && t.current == null) return t;
    }
    return null;
  }

  function waitingEmpty() {
    return sim.waitingUR.length == 0 &&
           sim.waitingSR.length == 0 &&
           sim.waitingNR.length == 0;
  }

  function busyEmpty() {
    for (var i = 0; i < technicians.length; i++) {
      if (technicians[i].current != null) return false;
    }
    return true;
  }

  function assign(ticket, tech) {
    var cfg = configs[ticket.pc];
    var duration = cfg ? cfg.duration : 0;
    ticket.at = sim.now;
    ticket.st = sim.now;
    ticket.ft = sim.now + duration;
    ticket.tid = tech.tid;
    ticket.status = "InService";
    tech.current = ticket;
  }

  // runs one minute: completions, arrivals, cancellations, assignment
  sim.step = function () {
    if (sim.finished) return;
    var now = sim.now;
    var assigned = false;

    // 1. completions
    for (var i = 0; i < technicians.length; i++) {
      var tech = technicians[i];
      var cur = tech.current;
      if (cur != null && cur.ft <= now) {
        cur.status = "Completed";
        if (cur.type == "NR") sim.nrDone++;
        else if (cur.type == "SR") sim.srDone++;
        else sim.urDone++;
        sim.sumWT += cur.st - cur.qt;
        sim.sumRes += cur.ft - cur.qt;
        tech.busyTime += cur.ft - cur.st;
        tech.current = null;
        sim.completed.push(cur);
      }
    }

    // 2. arrivals
    while (sim.reqIndex < requests.length && requests[sim.reqIndex].qt <= now) {
      var t = requests[sim.reqIndex];
      sim.reqIndex++;
      if (t.type == "UR") sim.waitingUR.push(t);
      else if (t.type == "SR") sim.waitingSR.push(t);
      else sim.waitingNR.push(t);
    }

    // 3. cancellations (only NR tickets can be cancelled)
    while (sim.canIndex < cancels.length && cancels[sim.canIndex].ct <= now) {
      var rid = cancels[sim.canIndex].rid;
      sim.canIndex++;
      var done = false;
      for (var j = 0; j < sim.waitingNR.length; j++) {
        if (sim.waitingNR[j].rid == rid) {
          sim.waitingNR[j].status = "Cancelled";
          sim.waitingNR.splice(j, 1);
          sim.cancelCount++;
          done = true;
          break;
        }
      }
      if (!done) {
        for (var j = 0; j < technicians.length; j++) {
          var tech = technicians[j];
          if (tech.current != null && tech.current.rid == rid &&
              tech.current.type == "NR") {
            tech.current.status = "Cancelled";
            tech.busyTime += now - tech.current.st;
            tech.current = null;
            sim.cancelCount++;
            break;
          }
        }
      }
    }

    // 4. assignment: UR first, then SR, then NR
    sim.waitingUR.sort(function (a, b) {
      if (a.pr != b.pr) return b.pr - a.pr;
      if (a.qt != b.qt) return a.qt - b.qt;
      return a.rid - b.rid;
    });

    while (sim.waitingUR.length > 0) {
      var tech = freeTechnician("GT") || freeTechnician("ST");
      if (tech == null) break;
      assign(sim.waitingUR.shift(), tech);
      assigned = true;
    }
    while (sim.waitingSR.length > 0) {
      var tech = freeTechnician("ST");
      if (tech == null) break;
      assign(sim.waitingSR.shift(), tech);
      assigned = true;
    }
    while (sim.waitingNR.length > 0) {
      var tech = freeTechnician("GT");
      if (tech == null) break;
      assign(sim.waitingNR.shift(), tech);
      assigned = true;
    }

    sim.now = now + 1;

    // end conditions
    var consumed = sim.reqIndex >= requests.length &&
                   sim.canIndex >= cancels.length;
    if (consumed && waitingEmpty() && busyEmpty()) {
      sim.simTime = now;
      sim.finished = true;
    } else if (consumed && busyEmpty() && !assigned && !waitingEmpty()) {
      // waiting tickets can never be served, for example an NR with no GT
      sim.simTime = now;
      sim.finished = true;
    }
  };

  sim.runAll = function () {
    while (!sim.finished) sim.step();
  };

  sim.locationOf = function (lid) {
    return locations[lid] ? locations[lid] : "?";
  };

  sim.categoryOf = function (pc) {
    return configs[pc] ? configs[pc].category : "?";
  };

  sim.minuteText = function (now) {
    function ticketText(t, showPR) {
      var s = t.rid + " (" + t.type + ", " + sim.locationOf(t.lid) +
              ", " + sim.categoryOf(t.pc);
      if (showPR) s += ", PR " + t.pr;
      return s + ")";
    }
    function listText(list, showPR) {
      if (list.length == 0) return "none";
      var parts = [];
      for (var i = 0; i < list.length; i++) parts.push(ticketText(list[i], showPR));
      return parts.join(", ");
    }

    var working = [];
    var freeST = 0, freeGT = 0;
    for (var i = 0; i < technicians.length; i++) {
      var tech = technicians[i];
      if (tech.current != null) {
        working.push("T" + tech.tid + " serving RID " + tech.current.rid +
                     " (" + tech.current.type + ", " +
                     sim.locationOf(tech.current.lid) + ", " +
                     sim.categoryOf(tech.current.pc) + ")");
      } else if (tech.type == "ST") { freeST++; }
      else { freeGT++; }
    }

    var doneIds = [];
    for (var i = 0; i < sim.completed.length; i++) doneIds.push(sim.completed[i].rid);

    var lines = [];
    lines.push("----- Minute " + now + " -----");
    lines.push("Waiting UR : " + listText(sim.waitingUR, true));
    lines.push("Waiting SR : " + listText(sim.waitingSR, false));
    lines.push("Waiting NR : " + listText(sim.waitingNR, false));
    lines.push("Available  : ST " + freeST + ", GT " + freeGT);
    lines.push("Working    : " + (working.length ? working.join(", ") : "none"));
    lines.push("Completed  : " + (doneIds.length ? doneIds.join(", ") : "none"));
    lines.push("--------------------");
    return lines.join("\n");
  };

  sim.outputText = function () {
    var done = sim.completed.slice();
    done.sort(function (a, b) {
      if (a.ft != b.ft) return a.ft - b.ft;
      return a.rid - b.rid;
    });

    var lines = [];
    lines.push("FT RID QT WT ST AT TID LID");
    for (var i = 0; i < done.length; i++) {
      var t = done[i];
      lines.push(t.ft + "   " + t.rid + "   " + t.qt + "  " +
                 (t.st - t.qt) + "  " + t.st + "  " + t.at + "  " +
                 t.tid + "   " + t.lid);
    }
    lines.push("");

    var completedTotal = sim.nrDone + sim.srDone + sim.urDone;
    var techCount = technicians.length;
    var totalBusy = 0;
    var individuals = [];
    for (var i = 0; i < technicians.length; i++) {
      totalBusy += technicians[i].busyTime;
      individuals.push("technician " + technicians[i].tid +
                       " = " + technicians[i].busyTime);
    }

    var avgWT = completedTotal > 0 ? sim.sumWT / completedTotal : 0;
    var avgRes = completedTotal > 0 ? sim.sumRes / completedTotal : 0;
    var avgBusy = techCount > 0 ? totalBusy / techCount : 0;
    var util = techCount > 0 ? 100 * totalBusy / (techCount * sim.simTime) : 0;

    lines.push("Requests: " + (sim.nrIn + sim.srIn + sim.urIn) +
               " [NR: " + sim.nrIn + ", SR: " + sim.srIn + ", UR: " + sim.urIn + "]");
    lines.push("Completed: " + completedTotal +
               " [NR: " + sim.nrDone + ", SR: " + sim.srDone + ", UR: " + sim.urDone + "]");
    lines.push("Cancelled: " + sim.cancelCount);
    lines.push("Locations: " + L);
    lines.push("Technicians: " + techCount +
               " [Specialist: " + stCount + ", General: " + gtCount + "]");
    lines.push("Average waiting time: " + avgWT.toFixed(2));
    lines.push("Average resolution time: " + avgRes.toFixed(2));
    lines.push("Average busy time: " + avgBusy.toFixed(2));
    lines.push("Simulation time: " + sim.simTime);
    lines.push("Average utilisation: " + util.toFixed(2) + "%");
    lines.push("");
    if (techCount == 0) {
      lines.push("Individual busy times: none. Total = 0 minutes.");
    } else {
      lines.push("Individual busy times: " + individuals.join("; ") +
                 ". Total = " + totalBusy + " minutes.");
    }
    return lines.join("\n") + "\n";
  };

  return sim;
}

// ---- page controls ----

var sim = null;
var logText = "";

function byId(id) {
  return document.getElementById(id);
}

function num(id) {
  var n = parseInt(byId(id).value, 10);
  return isNaN(n) ? 0 : n;
}

function clampCount(n) {
  if (n < 0) return 0;
  if (n > 50) return 50;
  return n;
}

function makeLabel(text, control) {
  var label = document.createElement("label");
  label.appendChild(document.createTextNode(text + " "));
  label.appendChild(control);
  return label;
}

function makeInput(type, className, value) {
  var input = document.createElement("input");
  input.type = type;
  input.className = className;
  input.value = value;
  return input;
}

function makeSelect(className) {
  var select = document.createElement("select");
  select.className = className;
  return select;
}

function addOption(select, value, text) {
  var option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  select.appendChild(option);
}

// locations

function readLocations() {
  var inputs = document.querySelectorAll(".loc-code");
  var result = [];
  for (var i = 0; i < inputs.length; i++) {
    var v = inputs[i].value.trim();
    result.push(v == "" ? "LOC" + (i + 1) : v);
  }
  return result;
}

function buildLocations(values) {
  var old = values || readLocations();
  var n = values ? values.length : clampCount(num("locCount"));
  byId("locCount").value = n;
  var box = byId("locationCodes");
  box.innerHTML = "";
  for (var i = 0; i < n; i++) {
    var div = document.createElement("div");
    var input = makeInput("text", "loc-code", old[i] || "");
    input.size = 12;
    input.placeholder = "e.g. LAB1";
    div.appendChild(makeLabel("Location " + (i + 1) + ":", input));
    box.appendChild(div);
  }
  refreshRequestOptions();
  updateGenerated();
}

// problem types

function readProblems() {
  var cats = document.querySelectorAll(".cfg-cat");
  var durs = document.querySelectorAll(".cfg-dur");
  var result = [];
  for (var i = 0; i < cats.length; i++) {
    var d = parseInt(durs[i].value, 10);
    result.push({ category: cats[i].value, duration: isNaN(d) ? 0 : d });
  }
  return result;
}

function buildProblems(values) {
  var old = values || readProblems();
  var n = values ? values.length : clampCount(num("configCount"));
  byId("configCount").value = n;
  var box = byId("problemTypes");
  box.innerHTML = "";
  for (var i = 0; i < n; i++) {
    var data = old[i] || { category: "B", duration: 3 };
    var div = document.createElement("div");
    var cat = makeSelect("cfg-cat");
    addOption(cat, "B", "B");
    addOption(cat, "H", "H");
    cat.value = data.category == "H" ? "H" : "B";
    var dur = makeInput("number", "cfg-dur", data.duration);
    dur.min = 0;
    div.appendChild(document.createTextNode("Problem " + (i + 1) + ": "));
    div.appendChild(makeLabel("Category", cat));
    div.appendChild(makeLabel("Duration (minutes)", dur));
    box.appendChild(div);
  }
  refreshRequestOptions();
  updateGenerated();
}

// requests

function fillOptionSelects(row, data) {
  var locs = readLocations();
  var probs = readProblems();

  var locSel = row.querySelector(".req-loc");
  var oldLoc = locSel.value;
  locSel.innerHTML = "";
  if (locs.length == 0) addOption(locSel, "1", "1");
  for (var i = 0; i < locs.length; i++) {
    addOption(locSel, String(i + 1), (i + 1) + " - " + locs[i]);
  }
  locSel.value = data ? String(data.lid) : (oldLoc || "1");
  if (locSel.value == "") locSel.value = "1";

  var pcSel = row.querySelector(".req-pc");
  var oldPc = pcSel.value;
  pcSel.innerHTML = "";
  if (probs.length == 0) addOption(pcSel, "1", "1");
  for (var i = 0; i < probs.length; i++) {
    addOption(pcSel, String(i + 1), (i + 1) + " - " + probs[i].category + " (" + probs[i].duration + " min)");
  }
  pcSel.value = data ? String(data.pc) : (oldPc || "1");
  if (pcSel.value == "") pcSel.value = "1";
}

function refreshRequestOptions() {
  var rows = document.querySelectorAll(".req-row");
  for (var i = 0; i < rows.length; i++) {
    fillOptionSelects(rows[i], null);
  }
}

function updatePR(row) {
  var type = row.querySelector(".req-type").value;
  row.querySelector(".req-pr").disabled = (type != "UR");
}

function nextRid() {
  var inputs = document.querySelectorAll(".req-rid");
  var max = 0;
  for (var i = 0; i < inputs.length; i++) {
    var v = parseInt(inputs[i].value, 10) || 0;
    if (v > max) max = v;
  }
  return max + 1;
}

function buildRequestRow(data) {
  if (!data) data = { type: "NR", qt: 1, rid: nextRid(), lid: 1, pc: 1, pr: 5 };

  var row = document.createElement("div");
  row.className = "req-row";

  var typeSel = makeSelect("req-type");
  addOption(typeSel, "NR", "NR");
  addOption(typeSel, "SR", "SR");
  addOption(typeSel, "UR", "UR");
  typeSel.value = data.type;
  row.appendChild(makeLabel("Request type", typeSel));

  row.appendChild(makeLabel("Arrival minute (QT)", makeInput("number", "req-qt", data.qt)));
  row.appendChild(makeLabel("Request ID (RID)", makeInput("number", "req-rid", data.rid)));

  row.appendChild(makeLabel("Location", makeSelect("req-loc")));
  row.appendChild(makeLabel("Problem", makeSelect("req-pc")));
  row.appendChild(makeLabel("Priority (PR, UR only)", makeInput("number", "req-pr", data.pr)));

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "remove-row";
  btn.textContent = "Remove";
  row.appendChild(btn);

  fillOptionSelects(row, data);
  updatePR(row);
  byId("requestList").appendChild(row);
  return row;
}

function readRequests() {
  var rows = document.querySelectorAll(".req-row");
  var result = [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    result.push({
      type: row.querySelector(".req-type").value,
      qt: parseInt(row.querySelector(".req-qt").value, 10) || 0,
      rid: parseInt(row.querySelector(".req-rid").value, 10) || 0,
      lid: parseInt(row.querySelector(".req-loc").value, 10) || 1,
      pc: parseInt(row.querySelector(".req-pc").value, 10) || 1,
      pr: parseInt(row.querySelector(".req-pr").value, 10) || 0
    });
  }
  // the simulation expects requests in arrival order
  result.sort(function (a, b) { return a.qt - b.qt; });
  return result;
}

// cancellations

function buildCancelRow(data) {
  if (!data) data = { ct: 1, rid: 1 };

  var row = document.createElement("div");
  row.className = "can-row";
  row.appendChild(makeLabel("Minute (CT)", makeInput("number", "can-ct", data.ct)));
  row.appendChild(makeLabel("Request ID (RID)", makeInput("number", "can-rid", data.rid)));

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "remove-row";
  btn.textContent = "Remove";
  row.appendChild(btn);

  byId("cancelList").appendChild(row);
  return row;
}

function readCancels() {
  var rows = document.querySelectorAll(".can-row");
  var result = [];
  for (var i = 0; i < rows.length; i++) {
    result.push({
      ct: parseInt(rows[i].querySelector(".can-ct").value, 10) || 0,
      rid: parseInt(rows[i].querySelector(".can-rid").value, 10) || 0
    });
  }
  result.sort(function (a, b) { return a.ct - b.ct; });
  return result;
}

// build the input file text from the form

function collectInputText() {
  var locs = readLocations();
  var probs = readProblems();
  var reqs = readRequests();
  var cans = readCancels();

  var lines = [];
  lines.push(String(locs.length));
  if (locs.length > 0) lines.push(locs.join(" "));
  lines.push(String(probs.length));
  for (var i = 0; i < probs.length; i++) {
    lines.push(probs[i].category + " " + probs[i].duration);
  }
  lines.push(num("stCount") + " " + num("gtCount"));
  lines.push(String(reqs.length));
  for (var i = 0; i < reqs.length; i++) {
    var r = reqs[i];
    var line = r.type + " " + r.qt + " " + r.rid + " " + r.lid + " " + r.pc;
    if (r.type == "UR") line += " " + r.pr;
    lines.push(line);
  }
  lines.push(String(cans.length));
  for (var i = 0; i < cans.length; i++) {
    lines.push(cans[i].ct + " " + cans[i].rid);
  }
  return lines.join("\n") + "\n";
}

function updateGenerated() {
  byId("generated").textContent = collectInputText();
}

// ---- run buttons ----

function showFinished() {
  var out = sim.outputText();
  byId("output").textContent = out;
  byId("downloadBtn").disabled = false;
  logText += "\nSimulation ends, Output file created.";
  byId("log").textContent = logText;
}

// one minute, then show that minute (used in interactive mode)
function stepOnce() {
  if (sim == null || sim.finished) {
    sim = createSimulation(collectInputText());
    logText = "";
    byId("downloadBtn").disabled = true;
    byId("output").textContent = "Nothing yet.";
  }
  var now = sim.now;
  sim.step();
  if (logText != "") logText += "\n";
  logText += sim.minuteText(now);
  byId("log").textContent = logText;
  if (sim.finished) showFinished();
}

function onRun() {
  sim = createSimulation(collectInputText());
  logText = "";
  byId("downloadBtn").disabled = true;
  byId("output").textContent = "Nothing yet.";

  if (byId("mode").value == "interactive") {
    // show minute 1, the user presses Next Minute after that
    stepOnce();
  } else {
    logText = "Silent Mode, Simulation Starts...";
    sim.runAll();
    byId("log").textContent = logText;
    showFinished();
  }
}

function onDownload() {
  if (sim == null) return;
  var blob = new Blob([sim.outputText()], { type: "text/plain" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "output.txt";
  a.click();
  URL.revokeObjectURL(a.href);
}

function onFormChange(e) {
  var t = e.target;
  if (t.id == "locCount") { buildLocations(); return; }
  if (t.id == "configCount") { buildProblems(); return; }
  if (t.classList.contains("loc-code") || t.classList.contains("cfg-cat") ||
      t.classList.contains("cfg-dur")) {
    refreshRequestOptions();
  }
  if (t.classList.contains("req-type")) {
    updatePR(t.closest(".req-row"));
  }
  updateGenerated();
}

// put the cursor in the first box of a newly added line
function focusRow(row, selector) {
  var el = row.querySelector(selector);
  if (el) el.focus();
}

// starting values (the sample input) and button events.
// only in a browser; the simulation part above is also used for tests.
if (typeof document !== "undefined") {
  buildLocations(["CSAI", "LAB1", "ADMIN"]);
  buildProblems([
    { category: "B", duration: 3 },
    { category: "B", duration: 4 },
    { category: "H", duration: 5 }
  ]);
  buildRequestRow({ type: "NR", qt: 1, rid: 1, lid: 1, pc: 1, pr: 5 });
  buildRequestRow({ type: "SR", qt: 1, rid: 2, lid: 2, pc: 3, pr: 5 });
  buildRequestRow({ type: "UR", qt: 1, rid: 3, lid: 3, pc: 1, pr: 9 });
  buildRequestRow({ type: "NR", qt: 2, rid: 4, lid: 2, pc: 1, pr: 5 });
  buildCancelRow({ ct: 3, rid: 4 });
  updateGenerated();

  byId("runBtn").addEventListener("click", onRun);
  byId("nextBtn").addEventListener("click", stepOnce);
  byId("downloadBtn").addEventListener("click", onDownload);
  byId("addRequest").addEventListener("click", function () {
    focusRow(buildRequestRow(), ".req-qt");
    updateGenerated();
  });
  byId("addCancel").addEventListener("click", function () {
    focusRow(buildCancelRow(), ".can-ct");
    updateGenerated();
  });
  byId("formArea").addEventListener("input", onFormChange);
  byId("formArea").addEventListener("change", onFormChange);
  byId("formArea").addEventListener("keydown", function (e) {
    if (e.key != "Enter") return;
    if (e.target.closest(".req-row")) {
      e.preventDefault();
      focusRow(buildRequestRow(), ".req-qt");
      updateGenerated();
    } else if (e.target.closest(".can-row")) {
      e.preventDefault();
      focusRow(buildCancelRow(), ".can-ct");
      updateGenerated();
    }
  });
  document.body.addEventListener("click", function (e) {
    if (e.target.classList.contains("remove-row")) {
      e.target.closest(".req-row, .can-row").remove();
      updateGenerated();
    }
  });
}

if (typeof module !== "undefined") {
  module.exports = {
    createSimulation: createSimulation,
    collectInputText: collectInputText
  };
}