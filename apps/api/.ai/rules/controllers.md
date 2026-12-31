---
paths:
  - 'app/Http/Controllers/**'
---

# Controllers

## Keep controllers light
A controller method reads the request, calls a service and returns the answer. Transactions, business checks and non-trivial queries go in a service, injected as a parameter of the method, not through the constructor.

## Validate with a Form Request
Never call `$request->validate()` or `Validator::make()` in a controller. Type-hint a Form Request from `app/Http/Requests` and read `$request->validated()`.

## Find records through the person
Look a record up through its owner: `$request->user()->projects()->findOrFail($id)`. Don't use route model binding or policies: someone else's record must answer 404.

## Answer lists with a cursor
Read one more item than the page, cut it with `ListPage`, and answer with `$this->page($items, $next)`. Don't use Laravel's `paginate()` methods: the contract gives `data` and `next_cursor`.
