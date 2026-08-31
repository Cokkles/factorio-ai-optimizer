local OUTPUT_PATH = "factorio-ai-companion/telemetry.json"
local CAPTURE_REQUEST_PATH = "factorio-ai-companion/capture-request.json"
local CAPTURE_BUTTON_NAME = "factorio-ai-companion-send-view"
local SCHEMA_VERSION = 1
local PROTOCOL_VERSION = 1
local SAMPLE_TICKS = 60
local MAX_PRODUCTION_ROWS = 10

local function safe(read)
  local ok, value, secondary = pcall(read)
  if ok then return value, secondary end
  return nil, nil
end

local function position(value)
  if not value then return nil end
  return { x = value.x, y = value.y }
end

local function enum_name(enum, value)
  if value == nil then return nil end
  for name, candidate in pairs(enum) do
    if candidate == value then return name end
  end
  return tostring(value)
end

local function sorted_mods()
  local result = {}
  local active = script.active_mods or {}
  for name, version in pairs(active) do
    table.insert(result, { name = name, version = version })
  end
  table.sort(result, function(left, right)
    if left.name == right.name then return left.version < right.version end
    return left.name < right.name
  end)
  return result
end

local function top_counts(counts)
  local result = {}
  for name, count in pairs(counts or {}) do
    if type(name) == "string" and type(count) == "number" and count > 0 then
      table.insert(result, { name = name, count = count })
    end
  end
  table.sort(result, function(left, right)
    if left.count == right.count then return left.name < right.name end
    return left.count > right.count
  end)
  while #result > MAX_PRODUCTION_ROWS do table.remove(result) end
  return result
end

local function module_contents(entity)
  local inventory = safe(function() return entity.get_module_inventory() end)
  if not inventory or not inventory.valid then return {} end
  local contents = safe(function() return inventory.get_contents() end) or {}
  local result = {}
  for key, value in pairs(contents) do
    if type(value) == "table" and value.name and value.count then
      local quality = value.quality
      if type(quality) == "table" then quality = safe(function() return quality.name end) end
      table.insert(result, { name = value.name, quality = quality or "normal", count = value.count })
    elseif type(key) == "string" and type(value) == "number" then
      table.insert(result, { name = key, quality = "normal", count = value })
    end
  end
  table.sort(result, function(left, right)
    if left.name == right.name then return left.quality < right.quality end
    return left.name < right.name
  end)
  return result
end

local function selected_entity(entity)
  if not entity or not entity.valid then return nil end
  local recipe, recipe_quality = safe(function() return entity.get_recipe() end)
  local status = safe(function() return entity.status end)
  local quality = safe(function() return entity.quality.name end) or "normal"
  local connected = safe(function() return entity.is_connected_to_electric_network() end)
  local energy = safe(function() return entity.energy end)
  local electric_network_id = safe(function() return entity.electric_network_id end)
  local disabled_by_control = safe(function() return entity.disabled_by_control_behavior end)
  local belt_shape = safe(function() return entity.belt_shape end)
  local pickup = safe(function() return entity.pickup_position end)
  local drop = safe(function() return entity.drop_position end)
  local tile_width = safe(function() return entity.tile_width end)
  local tile_height = safe(function() return entity.tile_height end)
  local unit_number = safe(function() return entity.unit_number end)
  local recipe_data = nil
  if recipe then
    recipe_data = { name = recipe.name, quality = recipe_quality and recipe_quality.name or "normal" }
  end
  return {
    name = entity.name,
    type = entity.type,
    unitNumber = unit_number,
    quality = quality,
    position = position(entity.position),
    direction = entity.direction,
    directionName = helpers.direction_to_string(entity.direction),
    tileWidth = tile_width,
    tileHeight = tile_height,
    status = status,
    statusName = enum_name(defines.entity_status, status),
    recipe = recipe_data,
    modules = module_contents(entity),
    energyJoules = energy,
    electricNetworkId = electric_network_id,
    electricConnected = connected,
    disabledByControlBehavior = disabled_by_control,
    beltShape = belt_shape,
    pickupPosition = position(pickup),
    dropPosition = position(drop)
  }
end

local function alert_count(player)
  local alerts = safe(function() return player.get_alerts() end)
  if not alerts then return nil end
  local count = 0
  for _, group in pairs(alerts) do
    if type(group) == "table" then
      local nested_alerts = 0
      for _, entries in pairs(group) do
        if type(entries) == "table" and entries[1] ~= nil then
          nested_alerts = nested_alerts + #entries
        end
      end
      if nested_alerts > 0 then
        count = count + nested_alerts
      elseif group[1] ~= nil then
        count = count + #group
      end
    end
  end
  return count
end

local function train_count(force, surface)
  local trains = safe(function() return force.get_trains(surface) end)
  if not trains then
    trains = safe(function()
      return game.train_manager.get_trains({ force = force, surface = surface })
    end)
  end
  return trains and #trains or nil
end

local function research(force)
  if not force.current_research then return nil end
  return { name = force.current_research.name, progress = force.research_progress }
end

local function surfaces()
  local result = {}
  for _, surface in pairs(game.surfaces) do
    table.insert(result, { index = surface.index, name = surface.name })
  end
  table.sort(result, function(left, right) return left.index < right.index end)
  return result
end

local function build_snapshot(player)
  local force = player.force
  local surface = player.surface
  local statistics = force.get_item_production_statistics(surface)
  return {
    schemaVersion = SCHEMA_VERSION,
    kind = "factorio-ai-companion-snapshot",
    mod = {
      name = "factorio-ai-companion-telemetry",
      version = script.active_mods["factorio-ai-companion-telemetry"] or "0.8.2",
      protocolVersion = PROTOCOL_VERSION
    },
    capabilities = {
      "selected-entity",
      "entity-status",
      "entity-recipe",
      "entity-modules",
      "entity-electric-state",
      "entity-circuit-disable-state",
      "research",
      "production-totals",
      "trains",
      "alerts",
      "surfaces",
      "profile-fingerprint"
    },
    game = {
      version = helpers.game_version,
      tick = game.tick,
      ticksPlayed = game.ticks_played,
      sessionId = (storage.session_id or "unknown-save") .. "-player-" .. player.index
    },
    profile = { mods = sorted_mods() },
    player = {
      index = player.index,
      force = force.name,
      surface = surface.name,
      position = position(player.position),
      zoom = safe(function() return player.zoom end)
    },
    selected = selected_entity(player.selected),
    force = {
      research = research(force),
      production = {
        topInputs = top_counts(statistics.input_counts),
        topOutputs = top_counts(statistics.output_counts)
      },
      trainCount = train_count(force, surface),
      alertCount = alert_count(player)
    },
    surfaces = surfaces()
  }
end

local function export_for_player(player)
  if not player or not player.valid or not player.connected then return end
  local snapshot = build_snapshot(player)
  helpers.write_file(OUTPUT_PATH, helpers.table_to_json(snapshot), false, player.index)
end

local function export_all()
  for _, player in pairs(game.connected_players) do export_for_player(player) end
end

local function ensure_capture_button(player)
  if not player or not player.valid then return end
  if player.gui.top[CAPTURE_BUTTON_NAME] then return end
  player.gui.top.add({
    type = "button",
    name = CAPTURE_BUTTON_NAME,
    caption = "Send to Companion",
    tooltip = "Capture this Factorio view and send it with the current read-only telemetry snapshot to the local companion."
  })
end

local function request_capture(player)
  if not player or not player.valid or not player.connected then return end
  storage.capture_sequence = (storage.capture_sequence or 0) + 1
  local snapshot = build_snapshot(player)
  helpers.write_file(OUTPUT_PATH, helpers.table_to_json(snapshot), false, player.index)
  local capture_id = tostring(player.index) .. "-" .. tostring(game.tick) .. "-" .. tostring(storage.capture_sequence)
  local capture_path = "factorio-ai-companion/capture-" .. capture_id .. ".png"
  game.take_screenshot({
    player = player,
    path = capture_path,
    show_gui = true,
    show_entity_info = true,
    anti_alias = true,
    force_render = true
  })
  game.set_wait_for_screenshots_to_finish()
  local selected = nil
  if player.selected and player.selected.valid then
    selected = {
      name = player.selected.name,
      type = player.selected.type,
      position = position(player.selected.position)
    }
  end
  local session_id = snapshot.game.sessionId
  local request = {
    schemaVersion = 1,
    kind = "factorio-ai-companion-capture-request",
    requestId = session_id .. "-capture-" .. capture_id,
    mod = snapshot.mod,
    game = { version = snapshot.game.version, tick = game.tick, sessionId = session_id },
    player = {
      index = player.index,
      force = player.force.name,
      surface = player.surface.name,
      position = position(player.position)
    },
    selected = selected,
    capture = { path = capture_path, showGui = true },
    telemetry = snapshot
  }
  helpers.write_file(CAPTURE_REQUEST_PATH, helpers.table_to_json(request), false, player.index)
  player.create_local_flying_text({ text = "Companion capture queued · " .. capture_id, create_at_cursor = true })
end

local function initialize()
  if not storage.session_id then
    storage.session_id = "save-" .. (game.default_map_gen_settings.seed or 0) .. "-" .. game.tick
  end
  for _, player in pairs(game.players) do ensure_capture_button(player) end
  export_all()
end

script.on_init(initialize)
script.on_configuration_changed(initialize)
script.on_event(defines.events.on_player_joined_game, function(event)
  local player = game.get_player(event.player_index)
  ensure_capture_button(player)
  export_for_player(player)
end)
script.on_event(defines.events.on_selected_entity_changed, function(event)
  export_for_player(game.get_player(event.player_index))
end)
script.on_event(defines.events.on_gui_click, function(event)
  if not event.element or not event.element.valid or event.element.name ~= CAPTURE_BUTTON_NAME then return end
  request_capture(game.get_player(event.player_index))
end)
script.on_nth_tick(SAMPLE_TICKS, export_all)
