using BattleTanks_Backend.Application;
using BattleTanks_Backend.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using StackExchange.Redis;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSignalR(options =>
{
    options.KeepAliveInterval = TimeSpan.FromSeconds(10);
    options.ClientTimeoutInterval = TimeSpan.FromSeconds(60);
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddDbContextPool<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Postgres")));

builder.Services.AddMiniProfiler(options =>
{
    options.RouteBasePath = "/profiler";
}).AddEntityFramework();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = builder.Configuration["Keycloak:Authority"];
        options.RequireHttpsMetadata = false;
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateAudience = false,
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddScoped<IPlayerRepository, EfPlayerRepository>();
builder.Services.AddScoped<IGameSessionRepository, EfGameSessionRepository>();
builder.Services.AddScoped<PlayerProvisioningService>();
builder.Services.AddScoped<RoomService>();

builder.Services.AddSingleton<IGameRoomService, GameRoomService>();
builder.Services.Configure<MqttOptions>(builder.Configuration.GetSection(MqttOptions.SectionName));
builder.Services.Configure<RedisOptions>(builder.Configuration.GetSection(RedisOptions.SectionName));
builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(builder.Configuration.GetValue<string>("Redis:ConnectionString") ?? "localhost:6379,abortConnect=false"));
builder.Services.AddSingleton<IRoomEventHistory, RedisRoomEventHistory>();
builder.Services.AddSingleton<IGameEventPublisher, MqttGameEventPublisher>();
builder.Services.AddHostedService(sp => (MqttGameEventPublisher)sp.GetRequiredService<IGameEventPublisher>());
builder.Services.AddHostedService<MqttGameEventArchiveService>();
builder.Services.AddHostedService<GameLoopBackgroundService>();
builder.Services.AddHostedService<EmptyRoomCleanupBackgroundService>();

builder.Services.AddScoped<IBenchmarkService, BenchmarkService>();
builder.Services.AddScoped<IRedisCacheService, RedisCacheService>();
builder.Services.AddScoped<IRankingCacheService, RankingCacheService>();
builder.Services.AddScoped<IRankingService, RankingService>();
builder.Services.AddScoped<IMatchResultService, MatchResultService>();
builder.Services.AddScoped<ISessionCacheService, SessionCacheService>();

var app = builder.Build();

app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.UseMiniProfiler();
}

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<BattleTanks_Backend.Hubs.GameHub>("/gamehub");

using (var scope = app.Services.CreateScope())
{
    var roomService = scope.ServiceProvider.GetRequiredService<RoomService>();
    await roomService.ReconcileStartupSessionsAsync();
}

app.Run();
