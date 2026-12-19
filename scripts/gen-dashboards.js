// Sinh file JSON dashboard Grafana: node scripts/gen-dashboards.js
const fs = require("fs");
const path = require("path");
const out = path.join(__dirname, "..", "monitoring", "grafana", "dashboards");
const ds = { type: "prometheus", uid: "prometheus" };

let id = 0;
function panel(type, title, targets, grid, extra = {}) {
  return {
    id: ++id, type, title, datasource: ds, gridPos: grid,
    targets: targets.map(([expr, legend], i) => ({ refId: String.fromCharCode(65 + i), expr, legendFormat: legend || "", datasource: ds })),
    fieldConfig: { defaults: Object.assign({}, extra.defaults || {}), overrides: [] },
    options: extra.options || {},
  };
}
const stat = (t, e, g, unit, thresholds) => panel("stat", t, [[e]], g, {
  defaults: { unit, thresholds: thresholds || { mode: "absolute", steps: [{ color: "green", value: null }] } },
  options: { reduceOptions: { calcs: ["lastNotNull"] }, colorMode: "background" },
});
const gauge = (t, e, g) => panel("gauge", t, [[e]], g, {
  defaults: { unit: "percent", min: 0, max: 100, thresholds: { mode: "absolute", steps: [{ color: "green", value: null }, { color: "orange", value: 70 }, { color: "red", value: 85 }] } },
});
const ts = (t, targets, g, unit) => panel("timeseries", t, targets, g, { defaults: { unit, custom: { fillOpacity: 10 } } });
const upDown = { mode: "absolute", steps: [{ color: "red", value: null }, { color: "green", value: 1 }] };

function dash(uid, title, panels) {
  return { uid, title, tags: ["todo"], timezone: "browser", schemaVersion: 39, version: 1, refresh: "15s",
    time: { from: "now-1h", to: "now" }, panels };
}
function write(name, d) { fs.writeFileSync(path.join(out, name), JSON.stringify(d, null, 2) + "\n"); id = 0; }

// 1. Phan cung VPS
write("server-hardware.json", dash("todo-server", "1. VPS - Phan cung (Node Exporter)", [
  stat("Uptime", "node_time_seconds - node_boot_time_seconds", { x: 0, y: 0, w: 4, h: 4 }, "s"),
  stat("So CPU core", "count(node_cpu_seconds_total{mode=\"idle\"})", { x: 4, y: 0, w: 4, h: 4 }, "none"),
  stat("Tong RAM", "node_memory_MemTotal_bytes", { x: 8, y: 0, w: 4, h: 4 }, "bytes"),
  stat("Tong o dia", "max(node_filesystem_size_bytes{fstype=~\"ext4|xfs|btrfs\"})", { x: 12, y: 0, w: 4, h: 4 }, "bytes"),
  stat("Load 1m", "node_load1", { x: 16, y: 0, w: 4, h: 4 }, "none"),
  stat("Prometheus targets UP", "sum(up)", { x: 20, y: 0, w: 4, h: 4 }, "none"),
  gauge("CPU %", "100 - (avg(rate(node_cpu_seconds_total{mode=\"idle\"}[5m])) * 100)", { x: 0, y: 4, w: 8, h: 6 }),
  gauge("RAM %", "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100", { x: 8, y: 4, w: 8, h: 6 }),
  gauge("Disk %", "max((1 - node_filesystem_avail_bytes{fstype=~\"ext4|xfs|btrfs\"} / node_filesystem_size_bytes{fstype=~\"ext4|xfs|btrfs\"}) * 100)", { x: 16, y: 4, w: 8, h: 6 }),
  ts("CPU theo mode", [["sum by (mode) (rate(node_cpu_seconds_total{mode!=\"idle\"}[5m])) * 100", "{{mode}}"]], { x: 0, y: 10, w: 12, h: 8 }, "percent"),
  ts("RAM", [["node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes", "Dang dung"], ["node_memory_MemAvailable_bytes", "Con trong"]], { x: 12, y: 10, w: 12, h: 8 }, "bytes"),
  ts("Network", [["sum(rate(node_network_receive_bytes_total{device!~\"lo|veth.*|docker.*|br-.*\"}[5m]))", "Nhan"], ["sum(rate(node_network_transmit_bytes_total{device!~\"lo|veth.*|docker.*|br-.*\"}[5m]))", "Gui"]], { x: 0, y: 18, w: 12, h: 8 }, "Bps"),
  ts("Disk I/O", [["sum(rate(node_disk_read_bytes_total[5m]))", "Doc"], ["sum(rate(node_disk_written_bytes_total[5m]))", "Ghi"]], { x: 12, y: 18, w: 12, h: 8 }, "Bps"),
]));

// 2. MongoDB
write("mongodb.json", dash("todo-mongodb", "2. MongoDB - Trang thai database", [
  stat("MongoDB UP", "max(mongodb_up)", { x: 0, y: 0, w: 4, h: 4 }, "none", upDown),
  stat("Backend ket noi DB", "max(todo_backend_mongodb_connected)", { x: 4, y: 0, w: 4, h: 4 }, "none", upDown),
  stat("Uptime", "max(mongodb_ss_uptime)", { x: 8, y: 0, w: 4, h: 4 }, "s"),
  stat("Connections hien tai", "max(mongodb_ss_connections{conn_type=\"current\"})", { x: 12, y: 0, w: 4, h: 4 }, "none"),
  stat("Du lieu DB todo", "sum(mongodb_dbstats_dataSize{database=\"todo\"})", { x: 16, y: 0, w: 4, h: 4 }, "bytes"),
  stat("RAM resident", "max(mongodb_ss_mem_resident) * 1024 * 1024", { x: 20, y: 0, w: 4, h: 4 }, "bytes"),
  ts("Operations / giay", [["sum by (legacy_op_type) (rate(mongodb_ss_opcounters[5m]))", "{{legacy_op_type}}"]], { x: 0, y: 4, w: 12, h: 8 }, "ops"),
  ts("Connections", [["mongodb_ss_connections{conn_type=~\"current|available\"}", "{{conn_type}}"]], { x: 12, y: 4, w: 12, h: 8 }, "none"),
  ts("So document theo collection", [["sum by (collection) (mongodb_collstats_storageStats_count{database=\"todo\"})", "{{collection}}"]], { x: 0, y: 12, w: 12, h: 8 }, "none"),
  ts("Network MongoDB", [["rate(mongodb_ss_network_bytesIn[5m])", "In"], ["rate(mongodb_ss_network_bytesOut[5m])", "Out"]], { x: 12, y: 12, w: 12, h: 8 }, "Bps"),
]));

// 3. Ung dung + container
write("app-containers.json", dash("todo-app", "3. Ung dung & Containers", [
  stat("Backend UP", "max(up{job=\"backend\"})", { x: 0, y: 0, w: 6, h: 4 }, "none", upDown),
  stat("Nginx UP", "max(nginx_up)", { x: 6, y: 0, w: 6, h: 4 }, "none", upDown),
  stat("Request/s (backend)", "sum(rate(todo_backend_http_requests_total[5m]))", { x: 12, y: 0, w: 6, h: 4 }, "reqps"),
  stat("Ti le loi 5xx", "(sum(rate(todo_backend_http_requests_total{status=~\"5..\"}[5m])) or vector(0)) / clamp_min(sum(rate(todo_backend_http_requests_total[5m])), 0.0001) * 100", { x: 18, y: 0, w: 6, h: 4 }, "percent"),
  ts("Request/s theo route", [["sum by (route, status) (rate(todo_backend_http_requests_total[5m]))", "{{route}} {{status}}"]], { x: 0, y: 4, w: 12, h: 8 }, "reqps"),
  ts("Latency p95", [["histogram_quantile(0.95, sum by (le) (rate(todo_backend_http_request_duration_seconds_bucket[5m])))", "p95"]], { x: 12, y: 4, w: 12, h: 8 }, "s"),
  ts("CPU theo container", [["sum by (name) (rate(container_cpu_usage_seconds_total{name=~\"todo-.*\"}[5m])) * 100", "{{name}}"]], { x: 0, y: 12, w: 12, h: 8 }, "percent"),
  ts("RAM theo container", [["sum by (name) (container_memory_usage_bytes{name=~\"todo-.*\"})", "{{name}}"]], { x: 12, y: 12, w: 12, h: 8 }, "bytes"),
  ts("Nginx connections", [["nginx_connections_active", "active"], ["rate(nginx_http_requests_total[5m])", "req/s"]], { x: 0, y: 20, w: 24, h: 7 }, "none"),
]));
console.log("Dashboards written to", out);
