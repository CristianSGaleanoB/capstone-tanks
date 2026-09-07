using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BattleTanks_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddDeclaredIndices : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_RoomPlayers_GameSessionId",
                table: "RoomPlayers");

            migrationBuilder.CreateIndex(
                name: "IX_Scores_Points",
                table: "Scores",
                column: "Points",
                descending: new bool[0]);

            migrationBuilder.CreateIndex(
                name: "IX_Scores_RecordedAt",
                table: "Scores",
                column: "RecordedAt");

            migrationBuilder.CreateIndex(
                name: "IX_RoomPlayers_GameSessionId_PlayerId",
                table: "RoomPlayers",
                columns: new[] { "GameSessionId", "PlayerId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Players_Id",
                table: "Players",
                column: "Id");

            migrationBuilder.CreateIndex(
                name: "IX_Players_Username",
                table: "Players",
                column: "Username",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_GameSessions_Id",
                table: "GameSessions",
                column: "Id");

            migrationBuilder.CreateIndex(
                name: "IX_GameSessions_Status",
                table: "GameSessions",
                column: "Status",
                filter: "\"Status\" = 1");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Scores_Points",
                table: "Scores");

            migrationBuilder.DropIndex(
                name: "IX_Scores_RecordedAt",
                table: "Scores");

            migrationBuilder.DropIndex(
                name: "IX_RoomPlayers_GameSessionId_PlayerId",
                table: "RoomPlayers");

            migrationBuilder.DropIndex(
                name: "IX_Players_Id",
                table: "Players");

            migrationBuilder.DropIndex(
                name: "IX_Players_Username",
                table: "Players");

            migrationBuilder.DropIndex(
                name: "IX_GameSessions_Id",
                table: "GameSessions");

            migrationBuilder.DropIndex(
                name: "IX_GameSessions_Status",
                table: "GameSessions");

            migrationBuilder.CreateIndex(
                name: "IX_RoomPlayers_GameSessionId",
                table: "RoomPlayers",
                column: "GameSessionId");
        }
    }
}
