local changes, page, text = require('tickwise.changes'), require('tickwise.page'), require('tickwise.text')

local M = { commands = { 'today', 'connect', 'key', 'demo', 'cancel', 'pause', 'resume', 'refresh', 'log', 'status', 'open', 'disconnect' } }

local SAME_FILE_SECONDS, RESTART_SECONDS = 5, 60
local options = { node = 'node', exclude = {}, machine = nil, folder = nil, headless = false }
local job, stopping = nil, false
local state = { status = 'loading', text = '', time = '', pending = 0, message = '' }
local last = { path = nil, at = 0 }

local function say(message, level) vim.notify(message, level or vim.log.levels.INFO, { title = 'Tickwise' }) end
local function root() return vim.fs.dirname(vim.fs.dirname(vim.fs.dirname(vim.fs.normalize(debug.getinfo(1, 'S').source:sub(2))))) end

local function send(message)
  if job then pcall(vim.fn.chansend, job, vim.json.encode(message) .. '\n') end
end

local function open_url(url)
  if not url:match('^https?://') then return end
  if vim.ui.open then vim.ui.open(url) return end
  local program = vim.fn.has('mac') == 1 and { 'open' } or vim.fn.has('win32') == 1 and { 'rundll32', 'url.dll,FileProtocolHandler' } or { 'xdg-open' }
  if vim.fn.executable(program[1]) == 1 then vim.fn.jobstart(vim.list_extend(program, { url }), { detach = true }) end
end

local on = {
  state = function(message)
    state = message
    vim.cmd('silent! redrawstatus')
    vim.api.nvim_exec_autocmds('User', { pattern = 'TickwiseChanged', modeline = false })
  end,
  say = function(message) say(message.text, message.error and vim.log.levels.WARN or nil) end,
  approve = function(message)
    say(text.get('approve'):format(message.code, message.url))
    open_url(message.url)
  end,
  open = function(message) open_url(message.url) end,
  page = function(message) page.show(message.title, message.lines, message.colors, message.filetype, text.get('close')) end,
  insecure = function(message)
    if vim.fn.confirm(text.get('insecure'), text.get('choices'), 1, 'Warning') ~= 2 then return end
    message.request.accepted = true
    send(message.request)
  end,
}

-- Neovim gives the output in pieces: the last one may be half a line.
local function reader()
  local rest = ''
  return function(_, pieces)
    pieces[1] = rest .. pieces[1]
    rest = table.remove(pieces)
    for _, line in ipairs(pieces) do
      local ok, message = pcall(vim.json.decode, line)
      if ok and on[message.type] then on[message.type](message) end
    end
  end
end

local function touch(write)
  if not job then return end
  local buffer = vim.api.nvim_get_current_buf()
  local path = changes.path(buffer)
  if not path then return end
  local now = vim.loop.now()
  -- The helper decides what counts. This only avoids telling it about every movement.
  if not write and path == last.path and now - last.at < SAME_FILE_SECONDS * 1000 then return end
  changes.attach(buffer)
  changes.flush(buffer)
  last = { path = path, at = now }
  local cursor = vim.api.nvim_win_get_cursor(0)
  local dap = package.loaded['dap']
  send({
    type = 'activity', path = path, cwd = vim.fs.normalize(vim.fn.getcwd()), filetype = vim.bo[buffer].filetype,
    lines = vim.api.nvim_buf_line_count(buffer), line = cursor[1], column = cursor[2] + 1, write = write,
    debugging = dap ~= nil and dap.session ~= nil and dap.session() ~= nil,
  })
end

local function watch()
  local group = vim.api.nvim_create_augroup('Tickwise', { clear = true })
  local function at(events, callback) vim.api.nvim_create_autocmd(events, { group = group, callback = callback }) end
  at({ 'BufEnter', 'CursorMoved', 'CursorMovedI', 'TextChanged', 'TextChangedI', 'FileType' }, function() touch(false) end)
  at('BufWritePost', function(event) if event.buf == vim.api.nvim_get_current_buf() then touch(true) end end)
  at({ 'FocusLost', 'VimSuspend' }, function() send({ type = 'focus', focused = false }) end)
  at({ 'FocusGained', 'VimResume' }, function() send({ type = 'focus', focused = true }) end)
  at('ColorScheme', page.colors)
  at('VimLeavePre', function() M.stop() end)
  changes.start(send)
  page.colors()
end

function M.setup(chosen)
  options = vim.tbl_extend('force', options, chosen or {})
  if vim.v.vim_did_enter == 1 then M.start() end
end

local watching = false
function M.start()
  if job then return true end
  -- A script that runs Neovim without a window is not you coding.
  if #vim.api.nvim_list_uis() == 0 and not options.headless then return false end
  if vim.fn.executable(options.node) == 0 then say(text.get('no_node'), vim.log.levels.WARN) return false end
  local helper = root() .. '/helper.mjs'
  if vim.fn.filereadable(helper) == 0 then say(text.get('no_helper'), vim.log.levels.WARN) return false end
  stopping = false
  local id = vim.fn.jobstart({ options.node, helper }, {
    on_stdout = reader(),
    on_exit = function(ended)
      if ended ~= job then return end
      job = nil
      if stopping then return end
      state = { status = 'error', text = '', time = '', pending = 0, message = text.get('stopped') }
      say(text.get('stopped'), vim.log.levels.WARN)
      vim.defer_fn(function() if not stopping then M.start() end end, RESTART_SECONDS * 1000)
    end,
  })
  if id <= 0 then say(text.get('no_node'), vim.log.levels.WARN) return false end
  job = id
  -- The state folder belongs to this computer. The configuration folder is often shared, so the key never goes there.
  send({
    type = 'start', folder = options.folder or vim.fs.normalize(vim.fn.stdpath('state')) .. '/tickwise',
    machine = options.machine or vim.loop.os_gethostname(), exclude = options.exclude, locale = text.language(),
  })
  if not watching then watching = true watch() end
  touch(false)
  return true
end

function M.stop()
  if not job then return end
  for _, buffer in ipairs(vim.api.nvim_list_bufs()) do changes.flush(buffer) end
  stopping = true
  local id = job
  send({ type = 'bye' })
  vim.fn.jobwait({ id }, 1500)
  job = nil
end

-- For your status line: require('tickwise').status()
function M.status() return state.text end
function M.state() return vim.deepcopy(state) end

local function ask(prompt, given, callback)
  if given then callback(given) return end
  vim.ui.input({ prompt = prompt }, function(answer) if answer and answer ~= '' then callback(answer) end end)
end

function M.command(words)
  local name, given = words[1] or 'today', words[2]
  if not vim.tbl_contains(M.commands, name) then say(text.get('unknown'):format(name, table.concat(M.commands, ', ')), vim.log.levels.WARN) return end
  if not M.start() then return end
  if name == 'connect' then
    ask(text.get('server'), given, function(server) send({ type = 'connect', server = server }) end)
  elseif name == 'key' then
    ask(text.get('server'), given, function(server)
      -- Typed out of sight, and never part of a command, which Neovim would remember.
      local key = vim.fn.inputsecret(text.get('key'))
      if key ~= '' then send({ type = 'key', server = server, key = key }) end
    end)
  elseif name == 'status' then
    local parts = { state.text }
    if state.pending > 0 then parts[#parts + 1] = text.get('pending'):format(state.pending) end
    if state.message ~= '' then parts[#parts + 1] = state.message end
    say(table.concat(parts, ', '))
  else
    send({ type = name })
  end
end

return M
