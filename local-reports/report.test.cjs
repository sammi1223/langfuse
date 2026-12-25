const {test} = require("node:test");
const assert = require("node:assert/strict");
const {JSDOM, VirtualConsole} = require("jsdom");
const path = require("node:path");
const fs = require("node:fs");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

function openReport(t) {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", error => errors.push(error.message));
    const {window} = new JSDOM(html, {runScripts:"dangerously", virtualConsole});
    t.after(() => {
        window.close();
        assert.deepEqual(errors, []);
    });
    return window.document;
}
async function load(page, data) {
    const input = page.querySelector("#file");
    const text = typeof data === "string" ? data : JSON.stringify(data);
    const file = {size: Buffer.byteLength(text), text: async () => text};
    Object.defineProperty(input, "files", {value:[file], configurable:true});
    await input.onchange({target:input});
}
async function importValid(page, data) {
    await load(page, data);
    assert.equal(page.querySelector("#notice").textContent, "");
    assert.match(page.querySelector("#source").textContent, /Imported file/);
}
function change(page, selector, value) {
    const field = page.querySelector(selector);
    field.value = value;
    field.dispatchEvent(new page.defaultView.Event("change"));
}
const cards = page => Array.from(page.querySelectorAll("article b"), x => x.textContent);
const cells = page => Array.from(page.querySelectorAll("td"), x => x.textContent);

test("sample data, search, filtered export and reset", async t => {
    const page = openReport(t);
    const first = cells(page)[0];
    assert.ok(first);
    const field = page.querySelector("#filter");
    field.value = "impossible-match";
    field.oninput();
    assert.equal(cells(page).length, 0);
    assert.ok(page.querySelector("#save").disabled);
    field.value = first;
    field.oninput();
    const win = page.defaultView;
    let downloaded;
    win.Blob = Blob;
    win.URL.createObjectURL = blob => { downloaded = blob; return "blob:test"; };
    win.URL.revokeObjectURL = () => {};
    win.HTMLAnchorElement.prototype.click = function () { assert.match(this.download, /\.json$/); };
    page.querySelector("#save").click();
    const rows = JSON.parse(await downloaded.text());
    assert.equal(rows.length, page.querySelectorAll("tbody tr").length);
    assert.equal(String(Object.values(rows[0])[0]), first);
    page.querySelector("#demo").click();
    assert.equal(field.value, "");
});
test("invalid inputs do not overwrite the current report", async t => {
    const page = openReport(t);
    const prior = cells(page);
    for (const [data, warning] of [["{", /Invalid JSON/], [[], /non-empty/], [[{}], /record 1/]]) {
        await load(page, data);
        assert.match(page.querySelector("#notice").textContent, warning);
        assert.deepEqual(cells(page), prior);
    }
});
test("a slow file read cannot replace a newer sample selection", async t => {
    const page = openReport(t);
    const input = page.querySelector("#file");
    const pending = input.onchange({target: {files:[{size:2, text: async () => "[]"}]}});
    page.querySelector("#demo").click();
    await pending;
    assert.equal(page.querySelector("#notice").textContent, "");
    assert.match(page.querySelector("#source").textContent, /Synthetic/);
});
const trace = {id:"a", name:"answer", release:"a", latency:1, totalCost:0};
test("distinguishes an exact 10% rise from a cost regression off zero", async t => {
    const page = openReport(t);
    await importValid(page,{data:[trace, {...trace,id:"b",release:"b",latency:1.1,totalCost:1}]});
    assert.deepEqual(cells(page), ["answer","1 → 1","+10.0%","From zero","Check"]);
    change(page,"#before","b");
    assert.equal(page.querySelector("#after").value,"a");
    assert.deepEqual(cards(page),["1","0","0"]);
});
test("nearest rank ignores one outlier in twenty and reports missing cost", async t => {
    const page = openReport(t);
    const next = Array.from({length:20},(_,i) => ({...trace,id:String(i),release:"b",latency:i ? 1 : 100,totalCost:null}));
    await importValid(page,[trace,...next]);
    assert.deepEqual(cells(page),["answer","1 → 20","0.0%","Missing","Partial"]);
    await load(page,[trace]);
    assert.match(page.querySelector("#notice").textContent, /at least two/);
    await load(page,[trace,trace]);
    assert.match(page.querySelector("#notice").textContent, /Duplicate ID/);
});
