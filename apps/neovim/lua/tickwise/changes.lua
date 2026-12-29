-- Watches what changes in a file. The text is turned into its shape right here:
-- every character becomes an "x", and only spaces and line breaks stay. The text itself goes nowhere.
local M = {}

local KEY_SECONDS = 1
local attached, pending, undo_seen = {}, {}, {}
local last_key, keys = 0, 0

-- Longer than anything a person types in one go, so always counted as unknown.
local function too_long(rows) return 'xxx' .. ('\n'):rep(rows) .. (rows == 0 and (' x'):rep(20) or '') end

local function shape(buffer, row, col, rows, last_col)
  if rows == 0 and last_col < 12 then return ('x'):rep(last_col) end
  if rows > 20 or (rows == 0 and last_col > 160) then return too_long(rows) end
  local ok, lines = pcall(vim.api.nvim_buf_get_text, buffer, row, col, row + rows, rows == 0 and col + last_col or last_col, {})
  if not ok then return too_long(rows) end
  -- A character of several bytes counts once.
  return (table.concat(lines, '\n'):gsub('[\128-\191]', ''):gsub('%S', 'x'))
end

-- Undoing and redoing are not new work.
local function is_undo(buffer)
  if vim.api.nvim_get_mode().mode:match('^[iR]') then return false end
  local tree = vim.api.nvim_buf_call(buffer, vim.fn.undotree)
  local before = undo_seen[buffer] or { last = -1, current = -1 }
  undo_seen[buffer] = { last = tree.seq_last, current = tree.seq_cur }
  return tree.seq_cur < tree.seq_last or (tree.seq_last == before.last and tree.seq_cur ~= before.current)
end

-- One key can make several changes: a line break, then its indentation. They are one piece of work.
local function follows(before, row, col, inserting)
  local after_start = row > before.row or (row == before.row and col >= before.col)
  local before_end = row < before.end_row or (row == before.end_row and col <= before.end_col)
  if after_start and before_end then return true end
  return inserting and row >= before.row - 1 and row <= before.end_row + 1
end

local function add(buffer, row, col, old_rows, rows, last_col)
  if not pending[buffer] then
    pending[buffer] = {}
    vim.schedule(function() M.flush(buffer) end)
  end
  local groups = pending[buffer]
  local group = groups[#groups]
  if not group or group.key ~= keys then
    -- No key pressed lately, or a file that is not in front of you: a tool did it.
    local tool = vim.loop.now() - last_key > KEY_SECONDS * 1000 or vim.api.nvim_get_current_buf() ~= buffer
    group = { key = keys, tool = tool, changes = {} }
    groups[#groups + 1] = group
  end
  local text = shape(buffer, row, col, rows, last_col)
  local end_row, end_col = row + rows, rows == 0 and col + last_col or last_col
  -- Whole lines come with their line break, which is not one more line.
  if col == 0 and rows > 0 and last_col == 0 then
    if #text:gsub('%s', '') > 2 then group.tool = true end
    text, old_rows = text:sub(1, -2), math.max(0, old_rows - 1)
  end
  local before = group.changes[#group.changes]
  if before and follows(before, row, col, vim.api.nvim_get_mode().mode:match('^[iR]') ~= nil) then
    before.text, before.old_rows = before.text .. text, math.max(before.old_rows, old_rows)
    before.end_row, before.end_col = end_row, end_col
  else
    group.changes[#group.changes + 1] = { row = row, col = col, old_rows = old_rows, text = text, end_row = end_row, end_col = end_col }
  end
end

function M.flush(buffer)
  local groups = pending[buffer]
  pending[buffer] = nil
  if not groups or not vim.api.nvim_buf_is_valid(buffer) then return end
  local path = M.path(buffer)
  if not path then return end
  local undo = is_undo(buffer)
  for _, group in ipairs(groups) do
    local changes = {}
    for index, change in ipairs(group.changes) do changes[index] = { text = change.text, removedLines = change.old_rows, startLine = change.row } end
    -- Several places at once from a single key is a formatter, a replacement or a plugin.
    M.send({ type = 'change', path = path, changes = changes, external = group.tool or #changes > 1, undo = undo })
  end
end

-- The full path of a real file, or nil for a terminal, a list, a help page or a remote address.
function M.path(buffer)
  local name = vim.api.nvim_buf_get_name(buffer)
  if name == '' or vim.bo[buffer].buftype ~= '' or name:match('^%a[%w+.-]+://') or name:match('[/\\]$') then return nil end
  return vim.fs.normalize(name)
end

function M.attach(buffer)
  if attached[buffer] or not M.path(buffer) then return end
  attached[buffer] = vim.api.nvim_buf_attach(buffer, false, {
    on_bytes = function(_, _, _, row, col, _, old_rows, _, _, rows, last_col) add(buffer, row, col, old_rows, rows, last_col) end,
    on_reload = function() pending[buffer] = nil end,
    on_detach = function() attached[buffer], pending[buffer], undo_seen[buffer] = nil, nil, nil end,
  }) or nil
end

function M.start(send)
  M.send = send
  -- Only the moment and the count are kept, never the key.
  vim.on_key(function() last_key, keys = vim.loop.now(), keys + 1 end, vim.api.nvim_create_namespace('tickwise_keys'))
end

return M
