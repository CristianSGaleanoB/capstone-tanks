using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BattleTanks_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddEmptySinceToGameSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "EmptySince",
                table: "GameSessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE "GameSessions" AS session
                SET "EmptySince" = session."CreatedAt"
                WHERE session."Status" = 0
                  AND NOT EXISTS (
                    SELECT 1
                    FROM "RoomPlayers" AS player
                    WHERE player."GameSessionId" = session."Id"
                  );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EmptySince",
                table: "GameSessions");
        }
    }
}
