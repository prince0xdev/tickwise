<?php

use App\Enums;
use Symfony\Component\Yaml\Yaml;

it('has the values of the contract', function (string $enum, string $schema, ?string $property = null) {
    $schemas = Yaml::parseFile(base_path('../../packages/contract/openapi.yaml'))['components']['schemas'];
    $values = $property === null ? $schemas[$schema]['enum'] : $schemas[$schema]['properties'][$property]['enum'];

    expect(array_column($enum::cases(), 'value'))->toBe(array_values(array_filter($values)));
})->with([
    [Enums\ApiScope::class, 'Scope'],
    [Enums\WebhookEvent::class, 'WebhookEvent'],
    [Enums\KeyFormat::class, 'ApiKeyCreate', 'format'],
    [Enums\HeartbeatType::class, 'Heartbeat', 'type'],
    [Enums\Category::class, 'Heartbeat', 'category'],
    [Enums\DurationSource::class, 'Duration', 'source'],
    [Enums\JobKind::class, 'Job', 'kind'],
    [Enums\JobStatus::class, 'Job', 'status'],
    [Enums\AgentTool::class, 'AiSession', 'tool'],
    [Enums\GoalMetric::class, 'Goal', 'metric'],
    [Enums\GoalDirection::class, 'Goal', 'direction'],
    [Enums\GoalPeriod::class, 'Goal', 'period'],
    [Enums\ExportFormat::class, 'Export', 'format'],
    [Enums\ExportScope::class, 'Export', 'scope'],
    [Enums\ExportStatus::class, 'Export', 'status'],
    [Enums\AssistantProviderName::class, 'AssistantProvider', 'provider'],
    [Enums\MessageRole::class, 'Message', 'role'],
    [Enums\IntegrationProvider::class, 'Integration', 'provider'],
    [Enums\IntegrationStatus::class, 'Integration', 'status'],
    [Enums\PullRequestState::class, 'PullRequest', 'state'],
    [Enums\RuleField::class, 'Rule', 'field'],
    [Enums\RuleOperator::class, 'Rule', 'operator'],
    [Enums\RuleAction::class, 'Rule', 'action'],
    [Enums\EmbedKind::class, 'Embed', 'kind'],
    [Enums\EmbedRange::class, 'Embed', 'range'],
    [Enums\LeaderboardMetric::class, 'Leaderboard', 'metric'],
    [Enums\TeamRole::class, 'Team', 'role'],
    [Enums\InvoiceStatus::class, 'Invoice', 'status'],
    [Enums\DeliveryStatus::class, 'Delivery', 'status'],
]);
