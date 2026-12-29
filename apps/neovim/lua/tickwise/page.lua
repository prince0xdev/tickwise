-- Shows a few lines in a small window. "q" closes it.
local M = {}

function M.show(title, lines, colors, filetype, hint)
  local buffer = vim.api.nvim_create_buf(false, true)
  vim.api.nvim_buf_set_lines(buffer, 0, -1, false, lines)
  vim.bo[buffer].bufhidden = 'wipe'
  vim.bo[buffer].filetype = filetype
  vim.bo[buffer].modifiable = false
  local wide = 0
  for _, line in ipairs(lines) do wide = math.max(wide, vim.fn.strdisplaywidth(line)) end
  local width = math.max(20, math.min(math.max(wide + 2, 42), vim.o.columns - 4))
  local height = math.max(1, math.min(#lines, vim.o.lines - 6))
  local options = {
    relative = 'editor', style = 'minimal', border = 'rounded', width = width, height = height,
    row = math.max(0, math.floor((vim.o.lines - height) / 2) - 1), col = math.max(0, math.floor((vim.o.columns - width) / 2)),
    title = (' Tickwise, %s '):format(title), title_pos = 'center',
  }
  if vim.fn.has('nvim-0.10') == 1 then options.footer, options.footer_pos = (' %s '):format(hint), 'center' end
  vim.api.nvim_open_win(buffer, true, options)
  local space = vim.api.nvim_create_namespace('tickwise_page')
  for index, group in ipairs(colors or {}) do
    if group ~= '' then vim.api.nvim_buf_add_highlight(buffer, space, group, index - 1, 0, -1) end
  end
  for _, key in ipairs({ 'q', '<Esc>' }) do vim.keymap.set('n', key, '<Cmd>close<CR>', { buffer = buffer, nowait = true, silent = true }) end
end

-- Orange is always you, blue is always your agents.
function M.colors()
  local light = vim.o.background == 'light'
  vim.api.nvim_set_hl(0, 'TickwiseHuman', { fg = light and '#b45309' or '#fb923c', ctermfg = light and 130 or 208, default = true })
  vim.api.nvim_set_hl(0, 'TickwiseAgent', { fg = light and '#1d4ed8' or '#60a5fa', ctermfg = light and 26 or 75, default = true })
end

return M
