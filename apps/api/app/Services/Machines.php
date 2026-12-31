<?php

namespace App\Services;

use App\Models\DailySummary;
use App\Models\Machine;
use Illuminate\Support\Facades\DB;

class Machines
{
    /**
     * The time stays, without the name of the machine.
     */
    public function forget(Machine $machine): void
    {
        DB::transaction(function () use ($machine): void {
            DailySummary::query()->where('user_id', $machine->user_id)->where('dimension', 'machine')->where('value', $machine->id)->update(['value' => null]);
            $machine->delete();
        });
    }
}
