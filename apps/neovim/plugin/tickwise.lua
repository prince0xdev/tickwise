-- Loaded by Neovim on its own. Options go through require('tickwise').setup({ ... }).
if vim.g.loaded_tickwise then return end
vim.g.loaded_tickwise = true

if vim.fn.has('nvim-0.9') == 0 then
  vim.notify('Tickwise needs Neovim 0.9 or later.', vim.log.levels.WARN)
  return
end

vim.api.nvim_create_user_command('Tickwise', function(call) require('tickwise').command(call.fargs) end, {
  nargs = '*',
  desc = 'Tickwise: your coding time',
  complete = function(typed, line)
    if line:match('^%s*%S+%s+%S+%s') then return {} end
    return vim.tbl_filter(function(name) return vim.startswith(name, typed) end, require('tickwise').commands)
  end,
})

vim.api.nvim_create_autocmd('VimEnter', { once = true, callback = function() require('tickwise').start() end })
-- A plugin manager may load the plugin after Neovim has started.
if vim.v.vim_did_enter == 1 then vim.schedule(function() require('tickwise').start() end) end
