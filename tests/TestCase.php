<?php

namespace Tests;

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    private const TEST_DATABASE = 'viajesroxana_testing';

    public function createApplication(): Application
    {
        $app = parent::createApplication();

        $this->guardAgainstNonTestDatabase($app);

        return $app;
    }

    /**
     * Abort before any test can drop/migrate the local development database.
     */
    private function guardAgainstNonTestDatabase(Application $app): void
    {
        $connection = $app['config']->get('database.default');
        $database = $app['config']->get("database.connections.{$connection}.database");

        if (
            $app->environment('testing')
            && $connection === 'mysql'
            && $database === self::TEST_DATABASE
        ) {
            return;
        }

        throw new RuntimeException(
            "Tests aborted: environment [{$app->environment()}], connection [{$connection}], ".
            "database [{$database}]. Expected testing/mysql/".self::TEST_DATABASE.'.'
        );
    }
}
